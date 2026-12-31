import { FormEvent, useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Database,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sliders,
  Store,
  Sun,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  AlgoContainerNode,
  AlgorithmConfig,
  CloudUserSummary,
  GameItem,
  GameOrder,
  OrderStatus,
  PlayerRole,
  ShopId,
  WorldLighting,
  WorldSettings,
} from '../game/types';
import {
  DEFAULT_ALGO_CONFIG,
  DEFAULT_DOCKER_CONTAINERS,
  ROLE_META,
  SHOPS,
  createDefaultState,
  formatKz,
  normalizeText,
} from '../game/state';
import {
  adminAddCatalogItem,
  adminGrantBonus,
  adminListAllItems,
  adminListAllOrders,
  adminListAllUsers,
  adminSaveAlgoConfig,
  adminSaveDockerConfig,
  adminSaveWorldConfig,
  adminSeedInitialCatalog,
  adminSetUserRole,
  adminToggleItemStock,
  adminUpdateOrderStatus,
  checkIsAdminUser,
  deleteCloudItem,
  loadGlobalConfigs,
} from '../game/firebaseRepo';
import DockerAlgoView from './DockerAlgoView';
import ItemVisual from './ItemVisual';

type AdminTab = 'visao' | 'algoritmo' | 'catalogo' | 'pedidos' | 'mundo';

interface AdminPortalProps {
  authReady: boolean;
  authUser: User | null;
  authBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onExitToGame: () => void;
}

export default function AdminPortal({
  authReady,
  authUser,
  authBusy,
  onSignIn,
  onSignOut,
  onExitToGame,
}: AdminPortalProps) {
  const defaults = createDefaultState();
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [checkingRole, setCheckingRole] = useState<boolean>(false);
  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<AdminTab>('visao');

  const [users, setUsers] = useState<CloudUserSummary[]>([]);
  const [items, setItems] = useState<GameItem[]>([]);
  const [orders, setOrders] = useState<GameOrder[]>([]);
  const [algoConfig, setAlgoConfig] = useState<AlgorithmConfig>(DEFAULT_ALGO_CONFIG);
  const [dockerContainers, setDockerContainers] = useState<AlgoContainerNode[]>(() =>
    DEFAULT_DOCKER_CONTAINERS.map((c) => ({ ...c, connectsTo: [...c.connectsTo] }))
  );
  const [worldSettings, setWorldSettings] = useState<WorldSettings>(defaults.worldSettings);

  // New catalog item draft & search filter
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('9000');
  const [newShop, setNewShop] = useState<ShopId>('burger');
  const [newCategory, setNewCategory] = useState('Especial');
  const [newKeywords, setNewKeywords] = useState('hamburguer, oferta');
  const [catalogSearch, setCatalogSearch] = useState('');

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    setErrorMsg(null);
  };

  useEffect(() => {
    if (!statusMsg) return;
    const t = window.setTimeout(() => setStatusMsg(null), 3000);
    return () => window.clearTimeout(t);
  }, [statusMsg]);

  const loadAdminData = useCallback(async () => {
    setLoadingData(true);
    setErrorMsg(null);
    try {
      const [allUsers, allItems, allOrders, configs] = await Promise.all([
        adminListAllUsers(),
        adminListAllItems(),
        adminListAllOrders(),
        loadGlobalConfigs(),
      ]);
      setUsers(allUsers);
      setItems(allItems);
      setOrders(allOrders);
      setAlgoConfig(configs.algoConfig);
      setDockerContainers(configs.dockerContainers);
      setWorldSettings(configs.worldSettings);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao carregar dados do servidor.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!authUser) {
      setIsAdmin(false);
      return;
    }
    let cancelled = false;
    setCheckingRole(true);
    checkIsAdminUser(authUser)
      .then((allowed) => {
        if (cancelled) return;
        setIsAdmin(allowed);
        if (allowed) {
          void loadAdminData();
        }
      })
      .catch(() => {
        if (!cancelled) setIsAdmin(false);
      })
      .finally(() => {
        if (!cancelled) setCheckingRole(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, authUser, loadAdminData]);

  const handleSeedCatalog = async () => {
    if (!authUser) return;
    setLoadingData(true);
    try {
      const count = await adminSeedInitialCatalog(authUser.uid);
      await loadAdminData();
      flashStatus(`${count} artigos oficiais e configurações publicados na nuvem.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao publicar catálogo inicial.');
    } finally {
      setLoadingData(false);
    }
  };

  const handleAddItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!authUser || !newName.trim()) return;
    const price = Math.max(200, parseInt(newPrice.replace(/\D/g, ''), 10) || 5000);
    const shopDef = SHOPS.find((s) => s.id === newShop) ?? SHOPS[0];
    try {
      const created = await adminAddCatalogItem(authUser.uid, {
        name: newName.trim(),
        price,
        shopId: newShop,
        category: newCategory.trim() || 'Especial',
        description: `Artigo publicado pela administração em ${shopDef.name}.`,
        keywords: newKeywords,
        color: shopDef.color,
      });
      setItems((prev) => [created, ...prev]);
      setNewName('');
      flashStatus(`"${created.name}" publicado em ${shopDef.name}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao adicionar produto.');
    }
  };

  const handleToggleStock = async (item: GameItem) => {
    try {
      const nextStock = !item.inStock;
      await adminToggleItemStock(item.id, nextStock);
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, inStock: nextStock } : x)));
      flashStatus(nextStock ? `"${item.name}" reativado.` : `"${item.name}" pausado.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao atualizar stock.');
    }
  };

  const handleDeleteItem = async (item: GameItem) => {
    try {
      await deleteCloudItem(item.id);
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      flashStatus(`"${item.name}" removido.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao apagar produto.');
    }
  };

  const handleOrderStatus = async (order: GameOrder, nextStatus: OrderStatus) => {
    const docId = order.docId ?? order.id;
    try {
      await adminUpdateOrderStatus(docId, nextStatus);
      setOrders((prev) =>
        prev.map((o) => ((o.docId ?? o.id) === docId ? { ...o, status: nextStatus } : o))
      );
      flashStatus(`Pedido ${order.id} marcado como "${nextStatus}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao atualizar pedido.');
    }
  };

  const handleGrantBonus = async (target: CloudUserSummary) => {
    const nextWallet = target.walletKz + 25000;
    const nextCoins = target.begaCoins + 100;
    try {
      await adminGrantBonus(target.uid, nextWallet, nextCoins);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid ? { ...u, walletKz: nextWallet, begaCoins: nextCoins } : u
        )
      );
      flashStatus(`Bónus de +25.000 Kz e +100 Coins enviado para ${target.name}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao enviar bónus.');
    }
  };

  const handleSetUserRole = async (target: CloudUserSummary, role: PlayerRole) => {
    try {
      await adminSetUserRole(target.uid, role);
      setUsers((prev) => prev.map((u) => (u.uid === target.uid ? { ...u, role } : u)));
      flashStatus(`Papel de ${target.name} alterado para ${ROLE_META[role].label}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao alterar papel.');
    }
  };

  const handleSaveAlgo = async () => {
    const searchW = dockerContainers.find((c) => c.kind === 'pesquisa')?.weight ?? algoConfig.searchWeight;
    const saleW = dockerContainers.find((c) => c.kind === 'banca')?.weight ?? algoConfig.saleWeight;
    const buyW = dockerContainers.find((c) => c.kind === 'compras')?.weight ?? algoConfig.purchaseWeight;
    const syncedAlgo: AlgorithmConfig = {
      ...algoConfig,
      searchWeight: Math.max(1, Math.min(10, Math.round(searchW) || 1)),
      saleWeight: Math.max(1, Math.min(10, Math.round(saleW) || 1)),
      purchaseWeight: Math.max(1, Math.min(10, Math.round(buyW) || 1)),
    };
    try {
      await Promise.all([
        adminSaveAlgoConfig(syncedAlgo),
        adminSaveDockerConfig(dockerContainers),
      ]);
      setAlgoConfig(syncedAlgo);
      flashStatus('Docker virtual e pesos do algoritmo publicados na nuvem.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao guardar algoritmo.');
    }
  };

  const handleSaveWorld = async (override?: WorldSettings) => {
    const next = override ?? worldSettings;
    try {
      await adminSaveWorldConfig(next);
      setWorldSettings(next);
      flashStatus('Configuração do mundo atualizada em tempo real.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao guardar mundo.');
    }
  };

  // Auth Gate
  if (!authReady || checkingRole) {
    return (
      <div className="min-h-screen bg-[#0B0F17] text-slate-200 flex items-center justify-center p-4">
        <p className="text-sm text-slate-400">A verificar credenciais...</p>
      </div>
    );
  }

  if (!authUser) {
    return (
      <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#111827] border border-slate-800 rounded-2xl p-8 shadow-2xl space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-white">
                {worldSettings.adminDomainLabel}
              </h1>
              <p className="text-xs text-slate-400">
                Consola privada de administração O Bega
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            O acesso a este painel é validado diretamente no servidor através da conta Google autorizada do proprietário.
          </p>

          <button
            type="button"
            disabled={authBusy}
            onClick={onSignIn}
            className="w-full h-11 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-sm font-bold cursor-pointer"
          >
            {authBusy ? 'A autenticar...' : 'Entrar com Google (Admin)'}
          </button>

          <button
            type="button"
            onClick={onExitToGame}
            className="w-full inline-flex items-center justify-center gap-2 text-xs text-slate-400 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar ao mundo do jogador
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#111827] border border-rose-500/30 rounded-2xl p-8 shadow-2xl space-y-5">
          <div className="flex items-center gap-3 text-rose-400">
            <Shield className="w-6 h-6" />
            <h1 className="font-display text-xl font-bold text-white">Acesso restrito</h1>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            A conta <strong>{authUser.email}</strong> não tem permissões de administrador no servidor. Apenas o proprietário autorizado pode aceder a esta consola.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onSignOut}
              className="w-full h-10 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-white cursor-pointer"
            >
              Terminar sessão e trocar conta
            </button>
            <button
              type="button"
              onClick={onExitToGame}
              className="w-full h-10 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              Voltar ao jogo O Bega
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalRevenue = orders.reduce((s, o) => s + o.total, 0);
  const catalogSearchClean = normalizeText(catalogSearch);
  const filteredCatalogItems = catalogSearchClean
    ? items.filter((item) => {
        const shopName = SHOPS.find((s) => s.id === item.shopId)?.name ?? '';
        return (
          normalizeText(item.name).includes(catalogSearchClean) ||
          normalizeText(item.category).includes(catalogSearchClean) ||
          normalizeText(item.shopId).includes(catalogSearchClean) ||
          normalizeText(shopName).includes(catalogSearchClean) ||
          normalizeText(item.sellerName ?? '').includes(catalogSearchClean) ||
          item.keywords.some((k) => normalizeText(k).includes(catalogSearchClean))
        );
      })
    : items;

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 bg-[#111827] border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Shield className="w-5 h-5 text-amber-400 shrink-0" />
            <span className="font-display font-bold text-base text-white truncate">
              {worldSettings.adminDomainLabel}
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-slate-400">
            {(
              [
                { id: 'visao', label: 'Visão geral' },
                { id: 'algoritmo', label: 'Algoritmo' },
                { id: 'catalogo', label: 'Catálogo' },
                { id: 'pedidos', label: 'Pedidos' },
                { id: 'mundo', label: 'Mundo & Domínio' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-1 whitespace-nowrap cursor-pointer ${
                  tab === t.id ? 'text-amber-400 font-semibold' : 'hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadAdminData()}
              className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Atualizar dados"
              title="Atualizar dados do servidor"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onExitToGame}
              className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
            >
              Ver jogo
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair
            </button>
          </div>
        </div>
        <div className="md:hidden flex items-center gap-2 px-4 pb-2.5 overflow-x-auto">
          {(
            [
              { id: 'visao', label: 'Visão' },
              { id: 'algoritmo', label: 'Algoritmo' },
              { id: 'catalogo', label: 'Catálogo' },
              { id: 'pedidos', label: 'Pedidos' },
              { id: 'mundo', label: 'Mundo' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                tab === t.id ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {statusMsg && (
          <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-medium break-words">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl bg-[#111827] border border-slate-800">
            <p className="text-xs text-slate-400">Receita total</p>
            <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
              {formatKz(totalRevenue)}
            </p>
          </div>
          <div className="p-5 rounded-xl bg-[#111827] border border-slate-800">
            <p className="text-xs text-slate-400">Pedidos na nuvem</p>
            <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
              {orders.length}
            </p>
          </div>
          <div className="p-5 rounded-xl bg-[#111827] border border-slate-800">
            <p className="text-xs text-slate-400">Jogadores registados</p>
            <p className="mt-2 font-display text-2xl font-bold text-amber-400 tabular-nums">
              {users.length}
            </p>
          </div>
          <div className="p-5 rounded-xl bg-[#111827] border border-slate-800">
            <p className="text-xs text-slate-400">Produtos no catálogo</p>
            <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
              {items.length}
            </p>
          </div>
        </div>

        {/* One-click initial cloud seed if catalog empty */}
        {items.length === 0 && !loadingData && (
          <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Database className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-white">Catálogo na nuvem vazio</p>
                <p className="text-xs text-slate-300 mt-0.5">
                  Publique os 10 produtos iniciais oficiais e a configuração padrão do mundo no Firestore com um clique.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleSeedCatalog()}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Publicar catálogo inicial
            </button>
          </div>
        )}

        {/* TAB: VISÃO GERAL (REAL PLAYERS LIST) */}
        {tab === 'visao' && (
          <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
            <div className="flex items-center gap-2 text-amber-400">
              <Users className="w-4 h-4" />
              <h2 className="font-display font-bold text-lg text-white">
                Jogadores individuais ({users.length})
              </h2>
            </div>

            {users.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">
                Ainda não há jogadores registados. Quando alguém entrar com Google no jogo, aparecerá aqui isolado pelo seu próprio ID.
              </p>
            ) : (
              <div className="divide-y divide-slate-800">
                {users.map((u) => (
                  <div
                    key={u.uid}
                    className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {u.name}
                        {u.email && (
                          <span className="ml-2 text-xs font-normal text-slate-400">{u.email}</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                        {ROLE_META[u.role].label} · {formatKz(u.walletKz)} · {u.begaCoins} Coins · {u.deliveriesDone} entregas
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleGrantBonus(u)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        +25.000 Kz / +100 Coins
                      </button>
                      <select
                        value={u.role}
                        onChange={(e) => void handleSetUserRole(u, e.target.value as PlayerRole)}
                        className="px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-white"
                      >
                        {(Object.keys(ROLE_META) as PlayerRole[]).map((r) => (
                          <option key={r} value={r}>
                            {ROLE_META[r].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: ALGORITMO (DOCKER VIRTUAL DE APPS & APIS) */}
        {tab === 'algoritmo' && (
          <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-amber-400">
                <Sliders className="w-5 h-5" />
                <div>
                  <h2 className="font-display font-bold text-xl text-white">
                    Docker Virtual de Apps & APIs — Algoritmo O Bega
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Ligue, desligue, conecte e crie novos app-objetos. Publicar sincroniza em tempo real com todos os jogadores.
                  </p>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={algoConfig.autoDispatchEnabled}
                  onChange={(e) =>
                    setAlgoConfig((prev) => ({ ...prev, autoDispatchEnabled: e.target.checked }))
                  }
                  className="w-4 h-4 accent-amber-500"
                />
                Sugestões automáticas ativas
              </label>
            </div>

            <DockerAlgoView
              containers={dockerContainers}
              stateForPreview={{
                ...defaults,
                items,
                orders,
                algoConfig,
                dockerContainers,
                worldSettings,
              }}
              theme="dark"
              onChangeContainers={setDockerContainers}
              onSaveGlobal={() => void handleSaveAlgo()}
              saveLabel="Publicar Docker global"
            />
          </div>
        )}

        {/* TAB: CATÁLOGO */}
        {tab === 'catalogo' && (
          <div className="space-y-6">
            <form
              onSubmit={(e) => void handleAddItem(e)}
              className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4"
            >
              <div className="flex items-center gap-2 text-amber-400">
                <Plus className="w-4 h-4" />
                <h2 className="font-display font-bold text-lg text-white">
                  Adicionar produto oficial às lojas 3D
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nome do artigo"
                  className="h-10 px-3 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm text-white"
                />
                <input
                  type="number"
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="Preço (Kz)"
                  className="h-10 px-3 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm text-white tabular-nums"
                />
                <select
                  value={newShop}
                  onChange={(e) => setNewShop(e.target.value as ShopId)}
                  className="h-10 px-3 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm text-white"
                >
                  {SHOPS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newKeywords}
                  onChange={(e) => setNewKeywords(e.target.value)}
                  placeholder="Keywords (ex: burger, doce)"
                  className="h-10 px-3 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm text-white"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Publicar no jogo
                </button>
              </div>
            </form>

            <div className="bg-[#111827] border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums">
                  <Store className="w-4 h-4" />
                  <span>
                    {catalogSearchClean
                      ? `${filteredCatalogItems.length} de ${items.length} produtos no servidor`
                      : `${items.length} produtos no servidor`}
                  </span>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Pesquisar produto, loja ou categoria..."
                    aria-label="Pesquisar no catálogo"
                    className="w-full h-9 pl-9 pr-8 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  {catalogSearch && (
                    <button
                      type="button"
                      onClick={() => setCatalogSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-white cursor-pointer"
                      aria-label="Limpar pesquisa do catálogo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              {filteredCatalogItems.length === 0 ? (
                <div className="px-5 py-10 text-center space-y-2">
                  <p className="text-sm text-slate-400">
                    {catalogSearchClean
                      ? `Nenhum produto encontrado para "${catalogSearch}".`
                      : 'Nenhum produto no catálogo ainda.'}
                  </p>
                  {catalogSearchClean && (
                    <button
                      type="button"
                      onClick={() => setCatalogSearch('')}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                    >
                      Limpar pesquisa
                    </button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-slate-800">
                  {filteredCatalogItems.map((item) => (
                    <div
                      key={item.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ItemVisual item={item} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {item.name}
                            {item.isPlayerItem && (
                              <span className="ml-2 text-xs text-amber-400">
                                (Banca: {item.sellerName ?? 'Jogador'})
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-400">
                            {SHOPS.find((s) => s.id === item.shopId)?.name} · {item.salesCount} vendas · {formatKz(item.price)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleStock(item)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            item.inStock
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {item.inStock ? 'Em stock' : 'Pausado'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteItem(item)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                          aria-label="Apagar produto"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: PEDIDOS */}
        {tab === 'pedidos' && (
          <div className="bg-[#111827] border border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-2">
              <Truck className="w-4 h-4 text-amber-400" />
              <h2 className="font-display font-bold text-base text-white">Pedidos globais</h2>
            </div>
            {orders.length === 0 ? (
              <p className="p-8 text-sm text-slate-400 text-center">
                Ainda não existem pedidos registados na nuvem.
              </p>
            ) : (
              <div className="divide-y divide-slate-800">
                {orders.map((order) => (
                  <div
                    key={order.docId ?? order.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">
                        {order.id} · {order.buyerName}
                        {order.isAutoDrop && (
                          <span className="ml-2 text-xs text-amber-400">(Auto-entrega)</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-bold tabular-nums">{formatKz(order.total)}</span>
                      <select
                        value={order.status}
                        onChange={(e) => void handleOrderStatus(order, e.target.value as OrderStatus)}
                        className="h-9 px-2.5 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-white"
                      >
                        <option value="confirmado">Confirmado</option>
                        <option value="a-caminho">A caminho</option>
                        <option value="entregue">Entregue</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: MUNDO & DOMÍNIO */}
        {tab === 'mundo' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
              <div className="flex items-center gap-2 text-amber-400">
                <Sun className="w-4 h-4" />
                <h2 className="font-display font-bold text-lg text-white">Ambiente 3D em tempo real</h2>
              </div>
              <div className="flex gap-2">
                {(['dia', 'por-do-sol', 'noite'] as WorldLighting[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => void handleSaveWorld({ ...worldSettings, lighting: mode })}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer capitalize ${
                      worldSettings.lighting === mode
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {mode.replace('-', ' ')}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Rótulo do domínio separado de admin
                </label>
                <input
                  type="text"
                  value={worldSettings.adminDomainLabel}
                  onChange={(e) =>
                    setWorldSettings((prev) => ({ ...prev, adminDomainLabel: e.target.value }))
                  }
                  className="w-full h-10 px-3 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Mensagem do mundo
                </label>
                <input
                  type="text"
                  value={worldSettings.welcomeBanner}
                  onChange={(e) =>
                    setWorldSettings((prev) => ({ ...prev, welcomeBanner: e.target.value }))
                  }
                  className="w-full h-10 px-3 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm text-white"
                />
              </div>

              <button
                type="button"
                onClick={() => void handleSaveWorld()}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Guardar alterações do mundo
              </button>
            </div>

            <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
              <div className="flex items-center gap-2 text-emerald-400">
                <Shield className="w-4 h-4" />
                <h2 className="font-display font-bold text-lg text-white">Segurança no servidor</h2>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                O painel admin não possui botões visíveis na página do jogo e é protegido pelas regras de segurança do Firestore no servidor. Apenas a sua conta Google verificada (<strong className="text-white">{authUser.email}</strong>) ou utilizadores autorizados na coleção <code className="text-amber-400">admins</code> podem ler ou editar dados globais.
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Caminho direto: <code className="text-amber-400">/admin</code>, <code className="text-amber-400">#/admin</code> ou <code className="text-amber-400">?portal=admin</code>.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
