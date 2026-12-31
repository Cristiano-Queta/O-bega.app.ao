import { FormEvent, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  LogIn,
  LogOut,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  User,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import {
  ActiveMission,
  AlgoContainerNode,
  CartEntry,
  GameItem,
  GameStoreState,
  PlayerRole,
  RecommendedShopResult,
  ShopId,
  WorldTelemetry,
} from '../game/types';
import { ROLE_META, SHOPS, formatKz, normalizeText } from '../game/state';
import { getLevelInfo } from '../game/missions';
import type {
  PlazaFeedEvent,
  RemotePlayerSnapshot,
  RoomId,
  RoomSummary,
  SharedContestedMission,
} from '../game/multiplayerTypes';
import DockerAlgoView from './DockerAlgoView';
import ItemVisual from './ItemVisual';
import Minimap from './Minimap';
import MissionHud, { MissionRewardBanner } from './MissionHud';
import MultiplayerPanel from './MultiplayerPanel';

type PanelMode = null | 'shop' | 'search' | 'sell' | 'role' | 'algo' | 'cart';

interface GameHudProps {
  state: GameStoreState;
  cart: CartEntry[];
  nearShopId: ShopId | null;
  topShop: RecommendedShopResult;
  shopRanking: RecommendedShopResult[];
  recommendedItems: GameItem[];
  topTerms: { term: string; count: number }[];
  muted: boolean;
  activePanel: PanelMode;
  activeShopId: ShopId | null;
  dockCollapsed: boolean;
  authUser: { uid: string; displayName: string | null; email: string | null } | null;
  authBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onToggleDock: () => void;
  onToggleMute: () => void;
  onOpenPanel: (panel: PanelMode, shopId?: ShopId) => void;
  onTeleportToShop: (shopId: ShopId) => void;
  onAddToCart: (itemId: string) => void;
  onUpdateCartQty: (itemId: string, delta: number) => void;
  onCheckout: () => void;
  onSearchSignal: (term: string) => void;
  onDispatchSmartDrop: (item: GameItem) => void;
  onCreatePlayerItem: (payload: {
    name: string;
    price: number;
    category: string;
    description: string;
    keywords: string;
    color: string;
  }) => void;
  onSimulateNpcSale: (itemId: string) => void;
  onDeletePlayerItem: (itemId: string) => void;
  onUpdateProfile: (patch: {
    name?: string;
    role?: PlayerRole;
    shirtColor?: string;
    hatColor?: string;
  }) => void;
  onUpdateDockerContainers: (next: AlgoContainerNode[]) => void;
  onVirtualMove: (dx: number, dz: number) => void;
  activeMission: ActiveMission | null;
  telemetry: WorldTelemetry;
  rewardBanner: MissionRewardBanner | null;
  onPickupMission: () => void;
  onDeliverMission: () => void;
  onClaimMissionReward: () => void;
  onCancelMission: () => void;
  onTeleportToDestination: (destinationId: string) => void;
  mpStatus: 'connecting' | 'online' | 'reconnecting' | 'offline';
  mpRoomId: RoomId;
  mpSelfId: string | null;
  mpRooms: RoomSummary[];
  mpPlayers: RemotePlayerSnapshot[];
  mpMissions: SharedContestedMission[];
  mpFeed: PlazaFeedEvent[];
  onSwitchRoom: (roomId: RoomId) => void;
  onClaimSharedMission: (missionId: string) => void;
}

const COLOR_SWATCHES = ['#FF5A00', '#DC2626', '#F59E0B', '#10B981', '#2563EB', '#1E293B', '#EC4899', '#FFFFFF'];

export default function GameHud({
  state,
  cart,
  nearShopId,
  topShop,
  shopRanking,
  recommendedItems,
  topTerms,
  muted,
  activePanel,
  activeShopId,
  dockCollapsed,
  authUser,
  authBusy,
  onSignIn,
  onSignOut,
  onToggleDock,
  onToggleMute,
  onOpenPanel,
  onTeleportToShop,
  onAddToCart,
  onUpdateCartQty,
  onCheckout,
  onSearchSignal,
  onDispatchSmartDrop,
  onCreatePlayerItem,
  onSimulateNpcSale,
  onDeletePlayerItem,
  onUpdateProfile,
  onUpdateDockerContainers,
  onVirtualMove,
  activeMission,
  telemetry,
  rewardBanner,
  onPickupMission,
  onDeliverMission,
  onClaimMissionReward,
  onCancelMission,
  onTeleportToDestination,
  mpStatus,
  mpRoomId,
  mpSelfId,
  mpRooms,
  mpPlayers,
  mpMissions,
  mpFeed,
  onSwitchRoom,
  onClaimSharedMission,
}: GameHudProps) {
  const [searchInput, setSearchInput] = useState('');
  const [shopSearchInput, setShopSearchInput] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('5500');
  const [newItemCategory, setNewItemCategory] = useState('Hambúrgueres');
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newItemKeywords, setNewItemKeywords] = useState('hamburguer, comida, especial');
  const [newItemColor, setNewItemColor] = useState('#F59E0B');

  useEffect(() => {
    setShopSearchInput('');
  }, [activeShopId, activePanel]);

  const cartCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);
  const cartTotal = cart.reduce((sum, entry) => {
    const itm = state.items.find((i) => i.id === entry.itemId);
    return sum + (itm ? itm.price * entry.quantity : 0);
  }, 0);

  const nearShop = SHOPS.find((s) => s.id === nearShopId);
  const activeShop = SHOPS.find((s) => s.id === activeShopId) ?? SHOPS[0];
  const topShopInfo = SHOPS.find((s) => s.id === topShop.shopId) ?? SHOPS[0];
  const roleInfo = ROLE_META[state.profile.role];
  const levelInfo = getLevelInfo(state.profile.xp ?? 0);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    onSearchSignal(searchInput.trim());
  };

  const handleSellSubmit = (e: FormEvent) => {
    e.preventDefault();
    const price = Math.max(500, parseInt(newItemPrice.replace(/\D/g, ''), 10) || 5000);
    if (!newItemName.trim()) return;
    onCreatePlayerItem({
      name: newItemName.trim(),
      price,
      category: newItemCategory,
      description: newItemDesc.trim() || `Produto vendido por ${state.profile.name} na praça O Bega.`,
      keywords: newItemKeywords.trim() || newItemName.trim(),
      color: newItemColor,
    });
    setNewItemName('');
    setNewItemDesc('');
  };

  const searchClean = normalizeText(searchInput);
  const searchMatches = state.items.filter((item) => {
    if (!item.inStock) return false;
    if (!searchClean) return true;
    return (
      normalizeText(item.name).includes(searchClean) ||
      normalizeText(item.category).includes(searchClean) ||
      item.keywords.some((k) => normalizeText(k).includes(searchClean) || searchClean.includes(normalizeText(k)))
    );
  });

  const shopAllItems = state.items.filter((i) => i.shopId === activeShop.id && i.inStock);
  const shopSearchClean = normalizeText(shopSearchInput);
  const shopItems = shopSearchClean
    ? shopAllItems.filter(
        (item) =>
          normalizeText(item.name).includes(shopSearchClean) ||
          normalizeText(item.category).includes(shopSearchClean) ||
          normalizeText(item.description).includes(shopSearchClean) ||
          item.keywords.some((k) => normalizeText(k).includes(shopSearchClean))
      )
    : shopAllItems;
  const playerItems = state.items.filter((i) => i.isPlayerItem);

  const openRealMissions = mpMissions.filter((m) => !m.completed && !m.claimedById);
  const nextRealOffer = openRealMissions[0] ?? null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Minimal HUD (Solid/rgba surfaces, zero backdrop-blur over WebGL) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="pointer-events-auto flex items-center gap-3 px-4 py-2 rounded-xl border border-white/15 shadow-lg text-white shrink-0"
            style={{ backgroundColor: 'rgba(20, 20, 19, 0.86)' }}
          >
            <span className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
              O Bega
            </span>
            <span className="hidden sm:inline text-white/30">|</span>
            <span className="hidden sm:inline text-xs font-medium text-amber-300 whitespace-nowrap">
              {roleInfo.label}
            </span>
          </div>

          <MultiplayerPanel
            connectionStatus={mpStatus}
            currentRoomId={mpRoomId}
            selfName={state.profile.name}
            selfId={mpSelfId}
            rooms={mpRooms}
            remotePlayers={mpPlayers}
            sharedMissions={mpMissions}
            feed={mpFeed}
            hasActiveMission={Boolean(activeMission)}
            onSwitchRoom={onSwitchRoom}
            onClaimMission={onClaimSharedMission}
          />
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div
            className="hidden sm:flex items-center gap-3 px-3.5 py-2 rounded-xl border border-white/15 shadow-lg text-white text-xs"
            style={{ backgroundColor: 'rgba(20, 20, 19, 0.86)' }}
          >
            <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
              <Wallet className="w-3.5 h-3.5 text-[#F59E0B]" />
              {formatKz(state.profile.walletKz)}
            </span>
            <span className="text-white/25">·</span>
            <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-amber-300">
              <Coins className="w-3.5 h-3.5" />
              {state.profile.begaCoins}
            </span>
            <span className="hidden lg:inline text-white/25">·</span>
            <div
              className="hidden lg:flex items-center gap-2"
              title={`${levelInfo.title} · ${levelInfo.currentXp}/${levelInfo.nextLevelXp} XP`}
            >
              <span className="px-1.5 py-0.5 rounded bg-[#FF5A00]/25 text-amber-200 font-bold text-[10px] tabular-nums">
                NV {String(levelInfo.level).padStart(2, '0')}
              </span>
              <div className="w-16 h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-[#FF5A00] rounded-full transition-all duration-300"
                  style={{ width: `${levelInfo.progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={authUser ? onSignOut : onSignIn}
            disabled={authBusy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 text-white text-xs font-semibold shadow-lg cursor-pointer hover:bg-black disabled:opacity-60 whitespace-nowrap"
            style={{ backgroundColor: 'rgba(20, 20, 19, 0.86)' }}
            title={authUser ? `Terminar sessão (${authUser.email ?? ''})` : 'Entrar com Google'}
          >
            {authUser ? <LogOut className="w-3.5 h-3.5" /> : <LogIn className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{authUser ? 'Sair' : 'Entrar'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="w-9 h-9 rounded-xl border border-white/15 text-white flex items-center justify-center shadow-lg cursor-pointer hover:bg-black"
            style={{ backgroundColor: 'rgba(20, 20, 19, 0.86)' }}
            aria-label={muted ? 'Ativar som' : 'Silenciar som'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onOpenPanel('cart')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#E54E00] text-white text-xs font-bold shadow-lg cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Cesto</span>
            {cartCount > 0 && (
              <span className="tabular-nums bg-black/25 px-1.5 py-0.5 rounded">{cartCount}</span>
            )}
          </button>
        </div>
      </div>

      {/* Middle Non-blocking Side Overlays: Mission Tracker (Left) + Minimap (Right) */}
      {!activePanel && (
        <div className="flex items-start justify-between gap-2 my-auto py-2 min-h-0">
          <div className="self-start">
            <MissionHud
              offer={nextRealOffer}
              pendingCount={openRealMissions.length}
              activeMission={activeMission}
              nearShopId={nearShopId}
              telemetry={telemetry}
              rewardBanner={rewardBanner}
              onAcceptOffer={() => {
                if (nextRealOffer) onClaimSharedMission(nextRealOffer.id);
              }}
              onOpenShops={() => onOpenPanel('search')}
              onPickupPackage={onPickupMission}
              onDeliverPackage={onDeliverMission}
              onClaimReward={onClaimMissionReward}
              onCancelMission={onCancelMission}
              onTeleportToShop={onTeleportToShop}
              onTeleportToDestination={onTeleportToDestination}
            />
          </div>

          <div className="hidden sm:block self-end">
            <Minimap
              telemetry={telemetry}
              activeMission={activeMission}
              topShopId={topShop.shopId}
              remotePlayers={mpPlayers}
              onTeleportToShop={onTeleportToShop}
              onTeleportToDestination={onTeleportToDestination}
            />
          </div>
        </div>
      )}

      {/* Subtle Bottom Stack: Proximity Prompt + Collapsible Dock */}
      <div className="flex flex-col items-center gap-2.5">
        {nearShop && !activePanel && (
          <button
            type="button"
            onClick={() => onOpenPanel('shop', nearShop.id)}
            className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-bold shadow-lg cursor-pointer border border-white/20"
            style={{ backgroundColor: nearShop.color }}
          >
            <Store className="w-4 h-4" />
            <span>Entrar em {nearShop.name}</span>
            <span className="bg-black/25 px-1.5 py-0.5 rounded text-[11px]">E</span>
          </button>
        )}

        {/* Touch Movement Pad on Mobile Only */}
        <div className="md:hidden pointer-events-auto self-start mb-1 grid grid-cols-3 gap-1">
          <div />
          <button
            type="button"
            onPointerDown={() => onVirtualMove(0, -1)}
            onPointerUp={() => onVirtualMove(0, 0)}
            onPointerLeave={() => onVirtualMove(0, 0)}
            className="w-10 h-10 rounded-lg text-white font-bold text-sm border border-white/15"
            style={{ backgroundColor: 'rgba(20,20,19,0.78)' }}
            aria-label="Frente"
          >
            ▲
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => onVirtualMove(-1, 0)}
            onPointerUp={() => onVirtualMove(0, 0)}
            onPointerLeave={() => onVirtualMove(0, 0)}
            className="w-10 h-10 rounded-lg text-white font-bold text-sm border border-white/15"
            style={{ backgroundColor: 'rgba(20,20,19,0.78)' }}
            aria-label="Esquerda"
          >
            ◄
          </button>
          <button
            type="button"
            onPointerDown={() => onVirtualMove(0, 1)}
            onPointerUp={() => onVirtualMove(0, 0)}
            onPointerLeave={() => onVirtualMove(0, 0)}
            className="w-10 h-10 rounded-lg text-white font-bold text-sm border border-white/15"
            style={{ backgroundColor: 'rgba(20,20,19,0.78)' }}
            aria-label="Trás"
          >
            ▼
          </button>
          <button
            type="button"
            onPointerDown={() => onVirtualMove(1, 0)}
            onPointerUp={() => onVirtualMove(0, 0)}
            onPointerLeave={() => onVirtualMove(0, 0)}
            className="w-10 h-10 rounded-lg text-white font-bold text-sm border border-white/15"
            style={{ backgroundColor: 'rgba(20,20,19,0.78)' }}
            aria-label="Direita"
          >
            ►
          </button>
        </div>

        {/* Collapsible Unified Bottom Control Dock */}
        <div className="pointer-events-auto flex flex-col items-center max-w-full">
          <button
            type="button"
            onClick={onToggleDock}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-t-lg text-[11px] font-semibold text-white/90 border border-b-0 border-white/15 cursor-pointer"
            style={{ backgroundColor: 'rgba(20, 20, 19, 0.88)' }}
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Mostrar controlos</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Recolher</span>
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div
              className="flex items-center gap-1.5 sm:gap-2 p-2 rounded-2xl border border-white/15 shadow-2xl overflow-x-auto max-w-[96vw]"
              style={{ backgroundColor: 'rgba(20, 20, 19, 0.9)' }}
            >
              <button
                type="button"
                onClick={() => onOpenPanel('search')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activePanel === 'search'
                    ? 'bg-[#FF5A00] text-white'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Pesquisar</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenPanel('sell')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activePanel === 'sell'
                    ? 'bg-[#F59E0B] text-[#141413]'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                <span>Minha Banca</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenPanel('role')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activePanel === 'role'
                    ? 'bg-emerald-500 text-white'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Papel</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenPanel('algo')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activePanel === 'algo'
                    ? 'bg-blue-500 text-white'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Algoritmo</span>
              </button>

              <span className="hidden md:inline-block h-5 w-px bg-white/15 mx-0.5" />

              {SHOPS.slice(0, 4).map((shop) => (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => onTeleportToShop(shop.id)}
                  className="hidden md:inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-medium text-white/80 hover:text-white hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
                  title={`Ir até ${shop.name}`}
                >
                  <Compass className="w-3 h-3" style={{ color: shop.color }} />
                  <span>{shop.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Panel Overlay (Solid crisp panels — zero WebGL lag) */}
      {activePanel && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(10, 12, 16, 0.58)' }}
          onClick={() => onOpenPanel(null)}
        >
          <div
            className="w-full max-w-2xl bg-[#FAFAF8] text-[#141413] rounded-2xl border border-black/10 shadow-2xl overflow-hidden flex flex-col max-h-[86vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-white border-b border-black/[0.08] flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#141413]">
                  {activePanel === 'shop' && activeShop.name}
                  {activePanel === 'search' && 'Pesquisar no mundo O Bega'}
                  {activePanel === 'sell' && 'A Sua Banca — Vender'}
                  {activePanel === 'role' && 'Escolha quem quer ser'}
                  {activePanel === 'algo' && 'Algoritmo O Bega'}
                  {activePanel === 'cart' && 'O seu cesto'}
                </h2>
                <p className="text-xs text-[#57534E]">
                  {activePanel === 'shop' && activeShop.subtitle}
                  {activePanel === 'search' && 'Tudo o que pesquisa ensina o algoritmo a entregar o que mais gosta.'}
                  {activePanel === 'sell' && 'Crie e venda produtos na praça para ganhar Kwanza e alimentar o algoritmo.'}
                  {activePanel === 'role' && 'Mude o seu papel, visual e bónus dentro do jogo quando quiser.'}
                  {activePanel === 'algo' && `Loja em destaque neste momento: ${topShopInfo.name} (${topShop.reason})`}
                  {activePanel === 'cart' && `Saldo disponível: ${formatKz(state.profile.walletKz)}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenPanel(null)}
                className="w-9 h-9 rounded-lg hover:bg-black/5 flex items-center justify-center cursor-pointer"
                aria-label="Fechar janela"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {/* SHOP PANEL */}
              {activePanel === 'shop' && (
                <>
                  {topShop.shopId === activeShop.id && (
                    <div className="px-4 py-2.5 rounded-xl bg-[#FFF7ED] border border-[#FF5A00]/25 text-xs text-[#9A3412] font-medium">
                      Destaque do Algoritmo · {topShop.reason}
                    </div>
                  )}

                  {activeShop.id === 'banca' && (
                    <button
                      type="button"
                      onClick={() => onOpenPanel('sell')}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#F59E0B] text-[#141413] text-xs font-bold cursor-pointer hover:bg-[#D97706] hover:text-white transition-colors"
                    >
                      Gerir e adicionar novos itens à Minha Banca
                    </button>
                  )}

                  <div className="space-y-1.5">
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={shopSearchInput}
                        onChange={(e) => setShopSearchInput(e.target.value)}
                        placeholder={`Pesquisar em ${activeShop.name}...`}
                        aria-label={`Pesquisar produtos em ${activeShop.name}`}
                        className="w-full h-10 pl-10 pr-9 rounded-xl bg-white border border-black/15 text-sm text-[#141413] placeholder:text-[#78716C] focus:outline-none focus:ring-2 focus:ring-[#FF5A00]"
                      />
                      {shopSearchInput && (
                        <button
                          type="button"
                          onClick={() => setShopSearchInput('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#78716C] hover:text-[#141413] hover:bg-black/5 cursor-pointer"
                          aria-label="Limpar pesquisa"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {shopSearchClean && (
                      <p className="text-[11px] text-[#78716C] px-1 tabular-nums">
                        {shopItems.length} de {shopAllItems.length} produtos encontrados
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {shopItems.length === 0 ? (
                      <div className="col-span-2 py-8 text-center space-y-2">
                        <p className="text-sm text-[#57534E]">
                          {shopSearchClean
                            ? `Nenhum produto encontrado para "${shopSearchInput}".`
                            : 'Nenhum item disponível nesta loja agora.'}
                        </p>
                        {shopSearchClean && (
                          <button
                            type="button"
                            onClick={() => setShopSearchInput('')}
                            className="px-3 py-1.5 rounded-lg bg-black/5 hover:bg-black/10 text-xs font-semibold text-[#141413] cursor-pointer"
                          >
                            Limpar pesquisa
                          </button>
                        )}
                      </div>
                    ) : (
                      shopItems.map((item) => {
                        const qty = cart.find((c) => c.itemId === item.id)?.quantity ?? 0;
                        return (
                          <div
                            key={item.id}
                            className="p-4 rounded-xl bg-white border border-black/[0.08] flex flex-col justify-between gap-3"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <ItemVisual item={item} size="md" />
                                <span className="text-[11px] text-[#78716C]">{item.category}</span>
                              </div>
                              <h3 className="mt-2 font-display font-bold text-sm text-[#141413]">
                                {item.name}
                              </h3>
                              <p className="mt-1 text-xs text-[#57534E] leading-relaxed">
                                {item.description}
                              </p>
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-black/[0.06]">
                              <span className="font-bold text-sm tabular-nums">{formatKz(item.price)}</span>
                              {qty > 0 ? (
                                <div className="inline-flex items-center gap-1 bg-[#141413] text-white rounded-lg p-0.5">
                                  <button
                                    type="button"
                                    onClick={() => onUpdateCartQty(item.id, -1)}
                                    className="w-7 h-7 flex items-center justify-center rounded hover:bg-white/15 cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="min-w-[18px] text-center text-xs font-bold tabular-nums">
                                    {qty}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onAddToCart(item.id)}
                                    className="w-7 h-7 flex items-center justify-center rounded hover:bg-white/15 cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onAddToCart(item.id)}
                                  className="px-3 py-1.5 rounded-lg bg-[#FF5A00] hover:bg-[#E54E00] text-white text-xs font-semibold cursor-pointer"
                                >
                                  + Comprar
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}

              {/* SEARCH PANEL */}
              {activePanel === 'search' && (
                <div className="space-y-4">
                  <form onSubmit={handleSearchSubmit} className="flex gap-2">
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Ex: hambúrguer, pizza, sumo, vitaminas, fones..."
                      className="flex-1 h-11 px-4 rounded-xl bg-white border border-black/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF5A00]"
                    />
                    <button
                      type="submit"
                      className="px-4 h-11 rounded-xl bg-[#141413] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Ensinar algoritmo
                    </button>
                  </form>

                  <div className="flex flex-wrap gap-1.5">
                    {['hambúrguer', 'frango', 'sumo', 'farmácia', 'flores', 'arroz'].map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          setSearchInput(term);
                          onSearchSignal(term);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#F2F0EB] hover:bg-[#FF5A00] hover:text-white text-xs font-medium transition-colors cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2">
                    {searchMatches.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-black/[0.07]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ItemVisual item={item} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{item.name}</p>
                            <p className="text-xs text-[#78716C] truncate">
                              {SHOPS.find((s) => s.id === item.shopId)?.name} · {formatKz(item.price)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onSearchSignal(item.name);
                            onAddToCart(item.id);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#FF5A00] text-white text-xs font-semibold cursor-pointer shrink-0"
                        >
                          + Cesto
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SELL PANEL (Minha Banca) */}
              {activePanel === 'sell' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSellSubmit}
                    className="p-4 rounded-xl bg-white border border-black/[0.08] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display font-bold text-sm">Criar produto para vender</h3>
                      <ItemVisual
                        item={{
                          name: newItemName || newItemCategory,
                          category: newItemCategory,
                          keywords: newItemKeywords.split(','),
                          color: newItemColor,
                          shopId: 'banca',
                        }}
                        size="sm"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={newItemName}
                        onChange={(e) => setNewItemName(e.target.value)}
                        placeholder="Nome do produto (ex: Hambúrguer Luanda)"
                        className="h-10 px-3 rounded-lg border border-black/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
                      />
                      <input
                        type="number"
                        required
                        min={500}
                        step={100}
                        value={newItemPrice}
                        onChange={(e) => setNewItemPrice(e.target.value)}
                        placeholder="Preço em Kz"
                        className="h-10 px-3 rounded-lg border border-black/15 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={newItemCategory}
                        onChange={(e) => setNewItemCategory(e.target.value)}
                        className="h-10 px-3 rounded-lg border border-black/15 text-sm bg-white"
                      >
                        <option value="Hambúrgueres">Hambúrgueres</option>
                        <option value="Comida Rápida">Comida Rápida</option>
                        <option value="Supermercado">Supermercado</option>
                        <option value="Bebidas">Bebidas</option>
                        <option value="Moda & Casa">Moda & Casa</option>
                        <option value="Eletrónica">Eletrónica</option>
                      </select>
                      <input
                        type="text"
                        value={newItemKeywords}
                        onChange={(e) => setNewItemKeywords(e.target.value)}
                        placeholder="Palavras-chave para o algoritmo"
                        className="h-10 px-3 rounded-lg border border-black/15 text-sm"
                      />
                    </div>
                    <input
                      type="text"
                      value={newItemDesc}
                      onChange={(e) => setNewItemDesc(e.target.value)}
                      placeholder="Descrição curta do artigo"
                      className="w-full h-10 px-3 rounded-lg border border-black/15 text-sm"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-1.5">
                        {COLOR_SWATCHES.slice(0, 6).map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setNewItemColor(c)}
                            className={`w-6 h-6 rounded-md cursor-pointer border ${
                              newItemColor === c ? 'ring-2 ring-[#141413] scale-110' : 'border-black/15'
                            }`}
                            style={{ backgroundColor: c }}
                            aria-label={`Cor ${c}`}
                          />
                        ))}
                      </div>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-[#141413] hover:bg-[#FF5A00] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Colocar à venda na praça
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2.5">
                    <h3 className="font-display font-bold text-sm">
                      Os seus artigos à venda ({playerItems.length})
                    </h3>
                    {playerItems.map((item) => (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-xl bg-white border border-black/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ItemVisual item={item} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{item.name}</p>
                            <p className="text-xs text-[#78716C] tabular-nums">
                              {formatKz(item.price)} · {item.salesCount} vendas
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onSimulateNpcSale(item.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Vender a cliente
                          </button>
                          {(!authUser || !item.sellerUid || item.sellerUid === authUser.uid) && (
                            <button
                              type="button"
                              onClick={() => onDeletePlayerItem(item.id)}
                              className="p-1.5 rounded-lg text-[#78716C] hover:text-[#B91C1C] hover:bg-black/5 cursor-pointer"
                              aria-label={`Remover ${item.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ROLE / AVATAR PANEL */}
              {activePanel === 'role' && (
                <div className="space-y-5">
                  <div className="p-3.5 rounded-xl bg-[#F2F0EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#141413]">
                        {authUser ? 'Conta ligada na nuvem' : 'A jogar no modo local'}
                      </p>
                      <p className="text-[11px] text-[#57534E] truncate">
                        {authUser
                          ? `${authUser.displayName ?? authUser.email ?? 'Jogador'} · progresso individual guardado`
                          : 'Entre com Google para guardar carteira, pedidos e algoritmo na nuvem.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={authUser ? onSignOut : onSignIn}
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                        authUser
                          ? 'bg-white border border-black/15 text-[#141413]'
                          : 'bg-[#FF5A00] text-white'
                      }`}
                    >
                      {authUser ? 'Terminar sessão' : 'Entrar com Google'}
                    </button>
                  </div>

                  <div>
                    <label htmlFor="player-name" className="block text-xs font-semibold mb-1.5">
                      Nome do seu personagem
                    </label>
                    <input
                      id="player-name"
                      type="text"
                      value={state.profile.name}
                      onChange={(e) => onUpdateProfile({ name: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg bg-white border border-black/15 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(Object.keys(ROLE_META) as PlayerRole[]).map((roleKey) => {
                      const meta = ROLE_META[roleKey];
                      const active = state.profile.role === roleKey;
                      return (
                        <button
                          key={roleKey}
                          type="button"
                          onClick={() =>
                            onUpdateProfile({
                              role: roleKey,
                              shirtColor: meta.defaultShirt,
                              hatColor: meta.defaultHat,
                            })
                          }
                          className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-[#141413] text-white border-[#141413]'
                              : 'bg-white text-[#141413] border-black/[0.08] hover:border-black/30'
                          }`}
                        >
                          <p className="font-display font-bold text-base">{meta.label}</p>
                          <p className={`text-xs mt-1 ${active ? 'text-white/75' : 'text-[#57534E]'}`}>
                            {meta.shortDesc}
                          </p>
                          <p
                            className={`text-[11px] mt-2 font-semibold ${
                              active ? 'text-amber-300' : 'text-[#FF5A00]'
                            }`}
                          >
                            {meta.perk}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-black/[0.07]">
                    <div>
                      <p className="text-xs font-semibold mb-2">Cor da camisola</p>
                      <div className="flex flex-wrap gap-2">
                        {COLOR_SWATCHES.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => onUpdateProfile({ shirtColor: c })}
                            className={`w-7 h-7 rounded-lg cursor-pointer border ${
                              state.profile.shirtColor === c ? 'ring-2 ring-[#FF5A00]' : 'border-black/20'
                            }`}
                            style={{ backgroundColor: c }}
                            aria-label={`Camisola ${c}`}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-semibold mb-2">Cor do capacete / boné</p>
                      <div className="flex flex-wrap gap-2">
                        {COLOR_SWATCHES.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => onUpdateProfile({ hatColor: c })}
                            className={`w-7 h-7 rounded-lg cursor-pointer border ${
                              state.profile.hatColor === c ? 'ring-2 ring-[#FF5A00]' : 'border-black/20'
                            }`}
                            style={{ backgroundColor: c }}
                            aria-label={`Chapéu ${c}`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ALGORITHM PANEL (VIRTUAL DOCKER OF APPS & APIS) */}
              {activePanel === 'algo' && (
                <div className="space-y-5">
                  <div className="p-4 rounded-xl bg-[#141413] text-white space-y-1.5">
                    <p className="text-xs text-amber-300 font-semibold">
                      Farol dourado ativo sobre {topShopInfo.name}
                    </p>
                    <p className="font-display text-lg font-bold">{topShop.reason}</p>
                    <p className="text-xs text-white/75">
                      Cada função é um app-objeto isolado. Ligue, desligue, conecte APIs ou crie novos containers abaixo.
                    </p>
                  </div>

                  <DockerAlgoView
                    containers={state.dockerContainers}
                    stateForPreview={state}
                    theme="light"
                    onChangeContainers={onUpdateDockerContainers}
                  />

                  {topTerms.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-[#141413] mb-2">
                        Termos que mais movem o seu algoritmo
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {topTerms.map((t) => (
                          <span
                            key={t.term}
                            className="text-xs text-[#44403C] bg-[#F2F0EB] px-2.5 py-1 rounded-md tabular-nums"
                          >
                            {t.term} · {t.count}x
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#141413]">
                      Ranking das lojas em tempo real
                    </p>
                    {shopRanking.map((r, i) => {
                      const s = SHOPS.find((x) => x.id === r.shopId)!;
                      return (
                        <div
                          key={r.shopId}
                          className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-white border border-black/[0.07] text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="font-bold text-[#78716C] tabular-nums">{i + 1}.</span>
                            <span className="font-semibold text-[#141413]">{s.name}</span>
                            <span className="text-[#78716C] hidden sm:inline">· {r.reason}</span>
                          </div>
                          <span className="font-bold tabular-nums text-[#FF5A00]">
                            {r.score.toFixed(1)} pts
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[#141413] mb-2">
                      Entregas inteligentes recomendadas para si
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {recommendedItems.slice(0, 4).map((item) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-white border border-black/[0.08] flex flex-col justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ItemVisual item={item} size="sm" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold truncate">{item.name}</p>
                              <p className="text-xs text-[#78716C] tabular-nums">{formatKz(item.price)}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDispatchSmartDrop(item)}
                            className="w-full py-1.5 rounded-lg bg-[#FF5A00] hover:bg-[#E54E00] text-white text-xs font-semibold cursor-pointer"
                          >
                            Receber agora por moto
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* CART PANEL */}
              {activePanel === 'cart' && (
                <div className="space-y-4">
                  {cart.length === 0 ? (
                    <div className="text-center py-8">
                      <p className="font-display font-bold text-lg">O cesto está vazio</p>
                      <p className="text-xs text-[#57534E] mt-1">
                        Aproxime-se de uma loja no mapa 3D ou clique em qualquer edifício para comprar.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2.5">
                        {cart.map((entry) => {
                          const item = state.items.find((i) => i.id === entry.itemId);
                          if (!item) return null;
                          return (
                            <div
                              key={entry.itemId}
                              className="p-3 rounded-xl bg-white border border-black/[0.08] flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <ItemVisual item={item} size="sm" />
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold truncate">{item.name}</p>
                                  <p className="text-xs text-[#78716C] tabular-nums">
                                    {formatKz(item.price * entry.quantity)}
                                  </p>
                                </div>
                              </div>
                              <div className="inline-flex items-center gap-1 bg-[#F2F0EB] rounded-lg p-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onUpdateCartQty(entry.itemId, -1)}
                                  className="w-7 h-7 flex items-center justify-center rounded hover:bg-black/10 cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="min-w-[20px] text-center text-xs font-bold tabular-nums">
                                  {entry.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onUpdateCartQty(entry.itemId, 1)}
                                  className="w-7 h-7 flex items-center justify-center rounded hover:bg-black/10 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="pt-3 border-t border-black/[0.08] flex items-center justify-between text-base font-bold">
                        <span>Total</span>
                        <span className="tabular-nums">{formatKz(cartTotal)}</span>
                      </div>

                      <button
                        type="button"
                        onClick={onCheckout}
                        className="w-full h-12 rounded-xl bg-[#FF5A00] hover:bg-[#E54E00] text-white text-sm font-bold cursor-pointer"
                      >
                        Encomendar e chamar estafeta moto
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
