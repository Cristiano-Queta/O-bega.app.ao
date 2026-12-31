import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from './firebase';
import {
  ActiveDeliveryEvent,
  ActiveMission,
  AlgoContainerNode,
  CartEntry,
  GameItem,
  GameOrder,
  GameStoreState,
  PlayerRole,
  ShopId,
  WorldTelemetry,
} from './game/types';
import { emitGameEvent } from './game/events';
import {
  createActiveMissionFromOffer,
  getDestinationById,
  getLevelInfo,
} from './game/missions';
import type { MissionRewardBanner } from './components/MissionHud';
import { MultiplayerClient } from './game/multiplayerClient';
import type {
  PlazaFeedEvent,
  RemotePlayerSnapshot,
  RoomId,
  RoomSummary,
  SharedContestedMission,
} from './game/multiplayerTypes';
import {
  SHOPS,
  STORAGE_KEY,
  computeRecommendations,
  inferShopFromTerm,
  loadGameState,
  sanitizeDockerContainers,
  saveGameState,
} from './game/state';
import {
  createCloudOrder,
  createPlayerStallItem,
  deleteCloudItem,
  ensureUserProfile,
  incrementItemMetrics,
  loadGlobalConfigs,
  loadPlayerOrders,
  loadPlayerVisibleItems,
  loadUserSignals,
  markOrderDelivered,
  recordUserSignal,
  updateUserCounters,
  updateUserProfileFields,
} from './game/firebaseRepo';
import {
  isAudioMuted,
  playBuySound,
  playDeliveryHorn,
  playPopSound,
  playSaleSound,
  setAudioMuted,
} from './game/audio';
import type { VoxelWorldController } from './game/voxelWorld';
import GameHud from './components/GameHud';

const AdminPortal = lazy(() => import('./components/AdminPortal'));

type PanelMode = null | 'shop' | 'search' | 'sell' | 'role' | 'algo' | 'cart';

function detectAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return (
    path.startsWith('/admin') ||
    hash.startsWith('#/admin') ||
    hash === '#admin' ||
    params.get('portal') === 'admin'
  );
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => detectAdminRoute());
  const [state, setState] = useState<GameStoreState>(() => loadGameState());
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState<boolean>(false);

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [activePanel, setActivePanel] = useState<PanelMode>(null);
  const [activeShopId, setActiveShopId] = useState<ShopId | null>(null);
  const [nearShopId, setNearShopId] = useState<ShopId | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(isAudioMuted());
  const [pendingDelivery, setPendingDelivery] = useState<ActiveDeliveryEvent | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [activeMission, setActiveMission] = useState<ActiveMission | null>(null);
  const [rewardBanner, setRewardBanner] = useState<MissionRewardBanner | null>(null);
  const [telemetry, setTelemetry] = useState<WorldTelemetry>({
    playerX: 0,
    playerZ: 6.2,
    playerYaw: Math.PI,
    motoVisible: false,
    motoX: 0,
    motoZ: 0,
    nearDestinationId: null,
  });
  const [mpStatus, setMpStatus] = useState<'connecting' | 'online' | 'reconnecting' | 'offline'>('connecting');
  const [mpRoomId, setMpRoomId] = useState<RoomId>('praca-01');
  const [mpSelfId, setMpSelfId] = useState<string | null>(null);
  const [mpRooms, setMpRooms] = useState<RoomSummary[]>([
    { id: 'praca-01', name: 'Praça Central 01', capacity: 50, count: 1 },
    { id: 'praca-02', name: 'Praça Central 02', capacity: 50, count: 0 },
    { id: 'comercial-01', name: 'Zona Comercial 01', capacity: 50, count: 0 },
  ]);
  const [mpPlayers, setMpPlayers] = useState<RemotePlayerSnapshot[]>([]);
  const [mpMissions, setMpMissions] = useState<SharedContestedMission[]>([]);
  const [mpFeed, setMpFeed] = useState<PlazaFeedEvent[]>([]);

  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const mpPlayersRef = useRef<RemotePlayerSnapshot[]>([]);
  const serverClaimedMissionIdRef = useRef<string | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<VoxelWorldController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const profileDebounceRef = useRef<number | null>(null);
  const cloudItemIdsRef = useRef<Set<string>>(new Set());
  const orderDocMapRef = useRef<Map<string, string>>(new Map());
  const stateRef = useRef<GameStoreState>(state);
  stateRef.current = state;
  const activeMissionRef = useRef<ActiveMission | null>(activeMission);
  activeMissionRef.current = activeMission;
  const rewardTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updateState = useCallback((updater: (prev: GameStoreState) => GameStoreState) => {
    setState((prev) => {
      const next = updater(prev);
      saveGameState(next);
      return next;
    });
  }, []);

  const applyRewardOutcome = useCallback(
    (missionId: string, title: string, rewardKz: number, rewardXp: number, rewardCoins: number) => {
      playSaleSound();
      const prevLevelInfo = getLevelInfo(stateRef.current.profile.xp ?? 0);
      const nextXp = (stateRef.current.profile.xp ?? 0) + rewardXp;
      const nextLevelInfo = getLevelInfo(nextXp);
      const nextWallet = stateRef.current.profile.walletKz + rewardKz;
      const nextCoins = stateRef.current.profile.begaCoins + rewardCoins;
      const nextDeliveries = stateRef.current.profile.deliveriesDone + 1;
      const nextMissions = (stateRef.current.profile.missionsDone ?? 0) + 1;

      updateState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          walletKz: nextWallet,
          begaCoins: nextCoins,
          deliveriesDone: nextDeliveries,
          xp: nextXp,
          level: nextLevelInfo.level,
          missionsDone: nextMissions,
        },
      }));

      const currentUser = auth.currentUser;
      if (currentUser) {
        void updateUserCounters(currentUser.uid, {
          walletKz: nextWallet,
          begaCoins: nextCoins,
          deliveriesDone: nextDeliveries,
          xp: nextXp,
          level: nextLevelInfo.level,
          missionsDone: nextMissions,
        }).catch(() => {});
      }

      const leveledUpTo = nextLevelInfo.level > prevLevelInfo.level ? nextLevelInfo.level : null;
      emitGameEvent('mission:completed', { missionId, rewardKz, rewardXp, rewardCoins });
      emitGameEvent('xp:gained', { amount: rewardXp, totalXp: nextXp, reason: title });
      if (leveledUpTo !== null) {
        emitGameEvent('level:up', {
          previousLevel: prevLevelInfo.level,
          newLevel: nextLevelInfo.level,
          title: nextLevelInfo.title,
        });
      }

      setRewardBanner({
        id: missionId,
        rewardKz,
        rewardXp,
        rewardCoins,
        leveledUpTo,
        levelTitle: nextLevelInfo.title,
      });
      if (rewardTimerRef.current) window.clearTimeout(rewardTimerRef.current);
      rewardTimerRef.current = window.setTimeout(() => setRewardBanner(null), 5000);

      serverClaimedMissionIdRef.current = null;
      setActiveMission(null);
    },
    [updateState]
  );

  // Connect real WebSocket multiplayer client when inside the 3D plaza route
  useEffect(() => {
    if (isAdminRoute) return;
    const p = stateRef.current.profile;
    const client = new MultiplayerClient(
      {
        roomId: 'praca-01',
        name: p.name,
        role: p.role,
        shirtColor: p.shirtColor,
        hatColor: p.hatColor,
        level: p.level ?? 1,
        x: 0,
        z: 6.2,
        yaw: Math.PI,
        carrying: false,
        status: 'explorar',
      },
      {
        onStatusChange: setMpStatus,
        onWorldInit: (data) => {
          setMpSelfId(data.selfId);
          setMpRoomId(data.roomId);
          setMpRooms(data.rooms);
          setMpMissions(data.missions);
          setMpFeed(data.feed);
        },
        onPlayersChange: (players) => {
          mpPlayersRef.current = players;
          setMpPlayers(players);
          worldRef.current?.setRemotePlayers(players);
        },
        onRoomCounts: setMpRooms,
        onMissionsSync: setMpMissions,
        onMissionClaimOk: (mission) => {
          playPopSound();
          serverClaimedMissionIdRef.current = mission.id;
          const accepted = createActiveMissionFromOffer(mission);
          setActiveMission(accepted);
          setRewardBanner(null);
          showToast(`Missão reservada! Recolha em ${mission.shopName}.`);
        },
        onMissionClaimRejected: (_id, reason) => {
          showToast(reason);
        },
        onMissionRewardConfirmed: (reward) => {
          const m = activeMissionRef.current;
          applyRewardOutcome(
            reward.missionId,
            m?.title ?? 'Entrega online',
            reward.rewardKz,
            reward.rewardXp,
            reward.rewardCoins
          );
        },
        onFeedEvent: (ev) => {
          setMpFeed((prev) => [...prev.slice(-19), ev]);
        },
        onError: (msg) => showToast(msg),
      }
    );
    mpClientRef.current = client;

    return () => {
      client.dispose();
      mpClientRef.current = null;
      worldRef.current?.setRemotePlayers([]);
    };
  }, [isAdminRoute, applyRewardOutcome, showToast]);

  // Broadcast player profile changes (name, role, colors, level) to the room
  useEffect(() => {
    mpClientRef.current?.sendProfile({
      name: state.profile.name,
      role: state.profile.role,
      shirtColor: state.profile.shirtColor,
      hatColor: state.profile.hatColor,
      level: state.profile.level ?? 1,
    });
  }, [
    state.profile.name,
    state.profile.role,
    state.profile.shirtColor,
    state.profile.hatColor,
    state.profile.level,
  ]);

  // Auth readiness gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Load user-isolated cloud data when signed in
  useEffect(() => {
    if (!authReady || !authUser || isAdminRoute) return;
    let cancelled = false;
    const uid = authUser.uid;

    Promise.all([
      ensureUserProfile(authUser),
      loadUserSignals(uid),
      loadPlayerOrders(uid),
      loadPlayerVisibleItems(uid),
      loadGlobalConfigs(),
    ])
      .then(([profile, signals, orders, items, configs]) => {
        if (cancelled) return;
        cloudItemIdsRef.current = new Set(items.map((i) => i.id));
        const docMap = new Map<string, string>();
        orders.forEach((o) => {
          if (o.docId) docMap.set(o.id, o.docId);
        });
        orderDocMapRef.current = docMap;

        updateState((prev) => ({
          ...prev,
          profile,
          signals,
          orders,
          items: items.length > 0 ? items : prev.items,
          worldSettings: configs.worldSettings,
          algoConfig: configs.algoConfig,
          dockerContainers: configs.dockerContainers,
        }));
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Erro ao sincronizar O Bega com Firestore:', err);
        showToast('Ligação à nuvem instável — a usar cache local.');
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, authUser, isAdminRoute, updateState, showToast]);

  // Live sync listeners (strictly gated on authReady && uid, compact docs only)
  useEffect(() => {
    if (!authReady || !authUser || isAdminRoute) return;
    const uid = authUser.uid;

    const unsubWorld = onSnapshot(
      doc(db, 'config', 'world'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        updateState((prev) => ({
          ...prev,
          worldSettings: {
            adminDomainLabel: String(d.adminDomainLabel ?? prev.worldSettings.adminDomainLabel),
            welcomeBanner: String(d.welcomeBanner ?? prev.worldSettings.welcomeBanner),
            lighting:
              d.lighting === 'por-do-sol' || d.lighting === 'noite' ? d.lighting : 'dia',
            worldSeed: String(d.worldSeed ?? prev.worldSettings.worldSeed),
          },
        }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'config/world');
      }
    );

    const unsubAlgo = onSnapshot(
      doc(db, 'config', 'algo'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        updateState((prev) => ({
          ...prev,
          algoConfig: {
            searchWeight: Math.max(1, Math.min(10, Number(d.searchWeight) || 3)),
            saleWeight: Math.max(1, Math.min(10, Number(d.saleWeight) || 4)),
            purchaseWeight: Math.max(1, Math.min(10, Number(d.purchaseWeight) || 2)),
            autoDispatchEnabled: d.autoDispatchEnabled !== false,
          },
        }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'config/algo');
      }
    );

    const unsubDocker = onSnapshot(
      doc(db, 'config', 'docker'),
      (snap) => {
        if (!snap.exists()) return;
        const nextContainers = sanitizeDockerContainers(snap.data().containers);
        updateState((prev) => ({
          ...prev,
          dockerContainers: nextContainers,
        }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'config/docker');
      }
    );

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const nextWallet = Number(d.walletKz);
        const nextCoins = Number(d.begaCoins);
        const nextXp = Number(d.xp);
        const nextLevel = Number(d.level);
        const nextMissions = Number(d.missionsDone);
        updateState((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            walletKz: Number.isFinite(nextWallet) ? Math.max(0, nextWallet) : prev.profile.walletKz,
            begaCoins: Number.isFinite(nextCoins) ? Math.max(0, nextCoins) : prev.profile.begaCoins,
            xp: Number.isFinite(nextXp) ? Math.max(0, nextXp) : prev.profile.xp,
            level: Number.isFinite(nextLevel) ? Math.max(1, nextLevel) : prev.profile.level,
            missionsDone: Number.isFinite(nextMissions) ? Math.max(0, nextMissions) : prev.profile.missionsDone,
            role:
              d.role === 'estafeta' || d.role === 'vendedor' || d.role === 'construtor'
                ? d.role
                : 'cliente',
          },
        }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }
    );

    return () => {
      unsubWorld();
      unsubAlgo();
      unsubDocker();
      unsubProfile();
    };
  }, [authReady, authUser, isAdminRoute, updateState]);

  const handleSignIn = useCallback(async () => {
    setAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      showToast(`Bem-vindo, ${cred.user.displayName ?? cred.user.email ?? 'Jogador'}!`);
    } catch (err) {
      console.error('Erro no login Google:', err);
      showToast('Não foi possível iniciar sessão com Google.');
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      cloudItemIdsRef.current.clear();
      orderDocMapRef.current.clear();
      showToast('Sessão terminada.');
    } catch (err) {
      console.error('Erro ao terminar sessão:', err);
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  // Cross-tab local fallback sync & route listeners
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && !authUser) {
        setState(loadGameState());
      }
    };
    const onHashOrPop = () => {
      setIsAdminRoute(detectAdminRoute());
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('hashchange', onHashOrPop);
    window.addEventListener('popstate', onHashOrPop);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('hashchange', onHashOrPop);
      window.removeEventListener('popstate', onHashOrPop);
    };
  }, [authUser]);

  // Keyboard shortcuts
  useEffect(() => {
    if (isAdminRoute) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.code === 'KeyH') setDockCollapsed((prev) => !prev);
      if (e.code === 'Escape') setActivePanel(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAdminRoute]);

  const recs = useMemo(() => computeRecommendations(state), [state]);

  const missionTarget = useMemo<{ x: number; z: number; mode: 'pickup' | 'dropoff' } | null>(() => {
    if (!activeMission || activeMission.deliveredToCustomer) return null;
    if (!activeMission.packagePickedUp) {
      const shop = SHOPS.find((s) => s.id === activeMission.shopId) ?? SHOPS[0];
      return { x: shop.x, z: shop.z, mode: 'pickup' };
    }
    const dest = getDestinationById(activeMission.destinationId);
    return { x: dest.x, z: dest.z, mode: 'dropoff' };
  }, [activeMission]);

  const isCarryingPackage = Boolean(activeMission?.packagePickedUp && !activeMission?.deliveredToCustomer);

  // Lazy-load Three.js 3D voxel world once when in player route
  useEffect(() => {
    if (isAdminRoute) return;
    const container = canvasMountRef.current;
    if (!container) return;

    let cancelled = false;
    let controller: VoxelWorldController | null = null;
    setWebglError(null);

    import('./game/voxelWorld')
      .then(({ mountVoxelWorld }) => {
        if (cancelled) return;
        controller = mountVoxelWorld(
          container,
          {
            role: state.profile.role,
            shirtColor: state.profile.shirtColor,
            hatColor: state.profile.hatColor,
            topShopId: recs.topShop.shopId,
            lighting: state.worldSettings.lighting,
            pendingDelivery,
            playerItemCount: state.items.filter((i) => i.isPlayerItem).length,
            missionTarget,
            isCarryingPackage,
          },
          {
            onSelectShop: (shopId) => {
              playPopSound();
              setActiveShopId(shopId);
              setActivePanel('shop');
            },
            onNearShopChange: (shopId) => {
              setNearShopId(shopId);
            },
            onNearDestinationChange: (destinationId) => {
              const m = activeMissionRef.current;
              if (
                m &&
                m.packagePickedUp &&
                !m.deliveredToCustomer &&
                m.step === 'deslocacao' &&
                m.destinationId === destinationId
              ) {
                setActiveMission((prev) =>
                  prev && prev.step === 'deslocacao' ? { ...prev, step: 'entregar' } : prev
                );
                emitGameEvent('mission:step', { missionId: m.id, step: 'entregar' });
              }
            },
            onSelectDestination: (destinationId) => {
              const m = activeMissionRef.current;
              if (m && m.packagePickedUp && !m.deliveredToCustomer && m.destinationId === destinationId) {
                playDeliveryHorn();
                setActiveMission((prev) =>
                  prev ? { ...prev, deliveredToCustomer: true, step: 'recompensa' } : prev
                );
                emitGameEvent('mission:step', { missionId: m.id, step: 'recompensa' });
                showToast('Encomenda entregue! Receba a sua recompensa.');
              }
            },
            onTelemetry: (nextTel) => {
              setTelemetry(nextTel);
              const carryingNow = Boolean(
                activeMissionRef.current?.packagePickedUp &&
                  !activeMissionRef.current?.deliveredToCustomer
              );
              mpClientRef.current?.sendMove(
                nextTel.playerX,
                nextTel.playerZ,
                nextTel.playerYaw,
                carryingNow,
                carryingNow ? 'entregar' : 'explorar'
              );
              emitGameEvent('player:moved', {
                x: nextTel.playerX,
                z: nextTel.playerZ,
                yaw: nextTel.playerYaw,
                role: stateRef.current.profile.role,
                carrying: carryingNow,
              });
            },
            onDeliveryArrived: (event) => {
              playDeliveryHorn();
              showToast(
                event.isAutoDrop
                  ? `Entrega inteligente chegou: ${event.label}`
                  : `A sua encomenda chegou: ${event.label}`
              );
              const nextDeliveries = stateRef.current.profile.deliveriesDone + 1;
              updateState((prev) => ({
                ...prev,
                orders: prev.orders.map((o) =>
                  o.id === event.id ? { ...o, status: 'entregue' } : o
                ),
                profile: {
                  ...prev.profile,
                  deliveriesDone: nextDeliveries,
                },
              }));

              const currentUser = auth.currentUser;
              if (currentUser) {
                const docId = orderDocMapRef.current.get(event.id);
                if (docId) {
                  void markOrderDelivered(docId).catch(() => {});
                }
                void updateUserCounters(currentUser.uid, { deliveriesDone: nextDeliveries }).catch(
                  () => {}
                );
              }
            },
          }
        );
        worldRef.current = controller;
        if (mpPlayersRef.current.length > 0) {
          controller.setRemotePlayers(mpPlayersRef.current);
        }
        if (mpPlayersRef.current.length > 0) {
          controller.setRemotePlayers(mpPlayersRef.current);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Erro ao iniciar mundo 3D O Bega:', err);
        setWebglError(err instanceof Error ? err.message : 'WebGL indisponível neste dispositivo');
      });

    return () => {
      cancelled = true;
      controller?.dispose();
      worldRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminRoute]);

  // Sync mutable React state into live Three.js scene
  useEffect(() => {
    worldRef.current?.syncState({
      role: state.profile.role,
      shirtColor: state.profile.shirtColor,
      hatColor: state.profile.hatColor,
      topShopId: recs.topShop.shopId,
      lighting: state.worldSettings.lighting,
      pendingDelivery,
      playerItemCount: state.items.filter((i) => i.isPlayerItem).length,
      missionTarget,
      isCarryingPackage,
    });
  }, [
    state.profile.role,
    state.profile.shirtColor,
    state.profile.hatColor,
    state.worldSettings.lighting,
    state.items,
    recs.topShop.shopId,
    pendingDelivery,
    missionTarget,
    isCarryingPackage,
  ]);

  const handleOpenPanel = (panel: PanelMode, shopId?: ShopId) => {
    playPopSound();
    if (shopId) setActiveShopId(shopId);
    setActivePanel(panel);
  };

  const handleAddToCart = (itemId: string) => {
    playPopSound();
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.itemId === itemId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { itemId, quantity: 1 }];
    });
    const item = state.items.find((i) => i.id === itemId);
    if (item) showToast(`${item.name} adicionado ao cesto`);
  };

  const handleUpdateCartQty = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.itemId === itemId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const dispatchOrder = (
    orderItems: { itemId: string; name: string; price: number; quantity: number; shopId: ShopId }[],
    isAutoDrop = false
  ) => {
    const total = orderItems.reduce((s, x) => s + x.price * x.quantity, 0);
    if (state.profile.walletKz < total && !isAutoDrop) {
      showToast('Saldo insuficiente na carteira. Venda na sua banca para ganhar Kz!');
      return;
    }

    const primaryShop = orderItems[0]?.shopId ?? 'burger';
    const orderId = `BG-${1001 + state.orders.length}`;
    const coinsBonus = Math.floor(total / 1000) * (state.profile.role === 'cliente' ? 6 : 4);
    const nextWallet = isAutoDrop ? state.profile.walletKz : Math.max(0, state.profile.walletKz - total);
    const nextCoins = state.profile.begaCoins + coinsBonus;
    const nextBought = state.profile.itemsBought + orderItems.reduce((s, x) => s + x.quantity, 0);

    const newOrder: GameOrder = {
      id: orderId,
      buyerUid: authUser?.uid,
      createdAt: new Date().toISOString(),
      items: orderItems,
      total: isAutoDrop ? 0 : total,
      shopId: primaryShop,
      status: 'a-caminho',
      buyerName: state.profile.name,
      isAutoDrop,
    };

    updateState((prev) => ({
      ...prev,
      orders: [newOrder, ...prev.orders],
      profile: {
        ...prev.profile,
        walletKz: nextWallet,
        begaCoins: nextCoins,
        itemsBought: nextBought,
      },
      items: prev.items.map((item) => {
        const ordered = orderItems.find((o) => o.itemId === item.id);
        return ordered ? { ...item, salesCount: item.salesCount + ordered.quantity } : item;
      }),
      signals: [
        ...prev.signals,
        ...orderItems.map((o) => ({
          term: o.name,
          source: 'compra' as const,
          shopId: o.shopId,
          timestamp: new Date().toISOString(),
        })),
      ],
    }));

    if (authUser) {
      void createCloudOrder(
        authUser.uid,
        state.profile.name,
        orderId,
        orderItems,
        isAutoDrop ? 0 : total,
        primaryShop,
        isAutoDrop
      )
        .then((saved) => {
          if (saved.docId) orderDocMapRef.current.set(orderId, saved.docId);
        })
        .catch(() => {});

      void updateUserCounters(authUser.uid, {
        walletKz: nextWallet,
        begaCoins: nextCoins,
        itemsBought: nextBought,
      }).catch(() => {});

      orderItems.forEach((o) => {
        if (cloudItemIdsRef.current.has(o.itemId)) {
          void incrementItemMetrics(o.itemId, o.quantity, 0).catch(() => {});
        }
        void recordUserSignal(authUser.uid, {
          term: o.name,
          source: 'compra',
          shopId: o.shopId,
        }).catch(() => {});
      });
    }

    if (!isAutoDrop && orderItems.length > 0) {
      const leadItem = orderItems[0];
      const fullItem = state.items.find((i) => i.id === leadItem.itemId);
      const itemLabel =
        orderItems.length > 1
          ? `${leadItem.name} (+${orderItems.length - 1})`
          : leadItem.name;
      mpClientRef.current?.publishOrder({
        orderId,
        shopId: primaryShop,
        itemName: itemLabel,
        itemCategory: fullItem?.category ?? 'Encomenda',
      });
    }

    playBuySound();
    setPendingDelivery({
      id: orderId,
      shopId: primaryShop,
      label: orderItems[0]?.name ?? 'Pedido O Bega',
      isAutoDrop,
      startedAt: Date.now(),
    });
    setActivePanel(null);
    showToast(
      isAutoDrop
        ? `Algoritmo despachou a moto com "${orderItems[0]?.name}"!`
        : `Pedido ${orderId} publicado como missão real na praça!`
    );
  };

  const handleCheckout = () => {
    const orderItems = cart
      .map((entry) => {
        const itm = state.items.find((i) => i.id === entry.itemId);
        if (!itm) return null;
        return {
          itemId: itm.id,
          name: itm.name,
          price: itm.price,
          quantity: entry.quantity,
          shopId: itm.shopId,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    if (orderItems.length === 0) return;
    setCart([]);
    dispatchOrder(orderItems, false);
  };

  const handleSearchSignal = (term: string) => {
    const matchedShop = inferShopFromTerm(term, state.items);
    const matchingItems = state.items.filter(
      (item) =>
        item.name.toLowerCase().includes(term.toLowerCase()) ||
        item.keywords.some((k) => term.toLowerCase().includes(k.toLowerCase()))
    );

    updateState((prev) => ({
      ...prev,
      signals: [
        ...prev.signals,
        {
          term,
          source: 'pesquisa',
          shopId: matchedShop,
          timestamp: new Date().toISOString(),
        },
      ],
      items: prev.items.map((item) =>
        matchingItems.some((m) => m.id === item.id)
          ? { ...item, searchHits: item.searchHits + 1 }
          : item
      ),
    }));

    if (authUser) {
      void recordUserSignal(authUser.uid, {
        term,
        source: 'pesquisa',
        shopId: matchedShop,
      }).catch(() => {});
      matchingItems.slice(0, 3).forEach((m) => {
        if (cloudItemIdsRef.current.has(m.id)) {
          void incrementItemMetrics(m.id, 0, 1).catch(() => {});
        }
      });
    }

    showToast(`Algoritmo aprendeu interesse em "${term}"`);

    if (state.algoConfig.autoDispatchEnabled && matchedShop) {
      const recentMatches = state.signals.filter(
        (s) => s.source === 'pesquisa' && s.term.toLowerCase().includes(term.toLowerCase())
      ).length;
      if (recentMatches >= 1) {
        const matchedItem = state.items.find((i) => i.shopId === matchedShop && i.inStock);
        if (matchedItem && !pendingDelivery) {
          showToast(`Farol dourado movido para ${matchedItem.name}! Abra "Algoritmo" para receber.`);
        }
      }
    }
  };

  const handleCreatePlayerItem = async (payload: {
    name: string;
    price: number;
    category: string;
    description: string;
    keywords: string;
    color: string;
  }) => {
    let createdItem: GameItem;
    if (authUser) {
      try {
        createdItem = await createPlayerStallItem(authUser.uid, state.profile.name, payload);
        cloudItemIdsRef.current.add(createdItem.id);
        void recordUserSignal(authUser.uid, {
          term: createdItem.name,
          source: 'venda',
          shopId: 'banca',
        }).catch(() => {});
      } catch (err) {
        console.error('Erro ao publicar item na banca:', err);
        showToast('Erro ao publicar na nuvem. Verifique a sua conta.');
        return;
      }
    } else {
      createdItem = {
        id: `plr-${Date.now()}`,
        name: payload.name,
        shopId: 'banca',
        category: payload.category,
        price: payload.price,
        description: payload.description,
        keywords: payload.keywords
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
        color: payload.color,
        sellerName: state.profile.name,
        isPlayerItem: true,
        inStock: true,
        salesCount: 0,
        searchHits: 0,
      };
    }

    updateState((prev) => ({
      ...prev,
      items: [createdItem, ...prev.items],
      signals: [
        ...prev.signals,
        {
          term: createdItem.name,
          source: 'venda',
          shopId: 'banca',
          timestamp: new Date().toISOString(),
        },
      ],
    }));
    playSaleSound();
    showToast(`"${createdItem.name}" já está à venda na Sua Banca!`);
  };

  const handleSimulateNpcSale = (itemId: string) => {
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;
    const bonusMult = state.profile.role === 'vendedor' ? 1.25 : 1;
    const payout = Math.round(item.price * bonusMult);
    const nextWallet = state.profile.walletKz + payout;
    const nextCoins = state.profile.begaCoins + 15;
    const nextSold = state.profile.itemsSold + 1;

    updateState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        walletKz: nextWallet,
        begaCoins: nextCoins,
        itemsSold: nextSold,
      },
      items: prev.items.map((x) =>
        x.id === itemId ? { ...x, salesCount: x.salesCount + 1 } : x
      ),
      signals: [
        ...prev.signals,
        {
          term: item.name,
          source: 'venda',
          shopId: 'banca',
          timestamp: new Date().toISOString(),
        },
      ],
    }));

    if (authUser) {
      void updateUserCounters(authUser.uid, {
        walletKz: nextWallet,
        begaCoins: nextCoins,
        itemsSold: nextSold,
      }).catch(() => {});
      if (cloudItemIdsRef.current.has(itemId)) {
        void incrementItemMetrics(itemId, 1, 0).catch(() => {});
      }
      void recordUserSignal(authUser.uid, {
        term: item.name,
        source: 'venda',
        shopId: 'banca',
      }).catch(() => {});
    }

    playSaleSound();
    showToast(`Venda realizada! +${payout.toLocaleString('pt-AO')} Kz e +15 Bega Coins`);
  };

  const handleDeletePlayerItem = (itemId: string) => {
    updateState((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.id !== itemId),
    }));
    if (authUser && cloudItemIdsRef.current.has(itemId)) {
      cloudItemIdsRef.current.delete(itemId);
      void deleteCloudItem(itemId).catch(() => {});
    }
    showToast('Artigo removido da sua banca');
  };

  const handleUpdateProfile = (patch: {
    name?: string;
    role?: PlayerRole;
    shirtColor?: string;
    hatColor?: string;
  }) => {
    updateState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
    if (authUser) {
      if (profileDebounceRef.current) window.clearTimeout(profileDebounceRef.current);
      // Debounce name typing saves (>= 1s) to stay quota-friendly
      const delay = patch.name !== undefined && Object.keys(patch).length === 1 ? 1000 : 120;
      profileDebounceRef.current = window.setTimeout(() => {
        void updateUserProfileFields(authUser.uid, patch).catch(() => {});
      }, delay);
    }
  };



  const handlePickupMission = () => {
    if (!activeMission) return;
    playBuySound();
    setActiveMission({ ...activeMission, packagePickedUp: true, step: 'deslocacao' });
    emitGameEvent('mission:step', { missionId: activeMission.id, step: 'deslocacao' });
    showToast(`Pacote recolhido! Leve até ${activeMission.destinationName}.`);
  };

  const handleDeliverMission = () => {
    if (!activeMission) return;
    playDeliveryHorn();
    setActiveMission({ ...activeMission, deliveredToCustomer: true, step: 'recompensa' });
    emitGameEvent('mission:step', { missionId: activeMission.id, step: 'recompensa' });
    showToast(`Entregue a ${activeMission.customerName}! Receba a recompensa.`);
  };

  const handleClaimMissionReward = () => {
    if (!activeMission) return;
    // Contested server-locked missions receive authoritative reward values from server
    if (serverClaimedMissionIdRef.current === activeMission.id && mpClientRef.current) {
      mpClientRef.current.completeMission(activeMission.id);
      return;
    }
    applyRewardOutcome(
      activeMission.id,
      activeMission.title,
      activeMission.rewardKz,
      activeMission.rewardXp,
      activeMission.rewardCoins
    );
  };

  const handleCancelMission = () => {
    if (!activeMission) return;
    if (serverClaimedMissionIdRef.current === activeMission.id) {
      mpClientRef.current?.releaseMission(activeMission.id);
      serverClaimedMissionIdRef.current = null;
    }
    emitGameEvent('mission:cancelled', { missionId: activeMission.id });
    setActiveMission(null);
    showToast('Missão cancelada.');
  };

  const exitAdminToGame = () => {
    if (window.location.pathname.startsWith('/admin')) {
      window.history.pushState({}, '', '/');
    } else {
      window.location.hash = '';
    }
    setIsAdminRoute(false);
  };

  // COMPLETELY SEPARATE SERVER-PROTECTED ADMIN CONSOLE (lazy-loaded)
  if (isAdminRoute) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#0B0F17] text-slate-300 flex items-center justify-center p-4 text-sm">
            A abrir consola administrativa...
          </div>
        }
      >
        <AdminPortal
          authReady={authReady}
          authUser={authUser}
          authBusy={authBusy}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
          onExitToGame={exitAdminToGame}
        />
      </Suspense>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#8ECAE6] select-none">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={canvasMountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Interactive 2D fallback map if WebGL is unavailable on device */}
      {webglError && (
        <div className="fixed inset-0 z-10 bg-[#6DA34D] flex flex-col items-center justify-center p-6">
          <div className="max-w-xl w-full bg-[#141413]/90 text-white rounded-2xl p-6 border border-white/15 space-y-4">
            <div>
              <h2 className="font-display text-xl font-bold">Mapa da Praça O Bega (Modo 2D)</h2>
              <p className="text-xs text-white/75 mt-1">
                O 3D WebGL não iniciou neste navegador ({webglError}). Pode explorar todas as lojas, vender na sua banca e usar o algoritmo normalmente abaixo.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {SHOPS.map((shop) => (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => handleOpenPanel('shop', shop.id)}
                  className="p-4 rounded-xl text-left text-white font-semibold text-xs shadow-md cursor-pointer hover:brightness-110 transition-all"
                  style={{ backgroundColor: shop.color }}
                >
                  <p className="font-display font-bold text-sm">{shop.name}</p>
                  {recs.topShop.shopId === shop.id && (
                    <p className="text-[10px] mt-1 text-amber-200">Destaque algoritmo</p>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <GameHud
        state={state}
        cart={cart}
        nearShopId={nearShopId}
        topShop={recs.topShop}
        shopRanking={recs.shopRanking}
        recommendedItems={recs.recommendedItems}
        topTerms={recs.topTerms}
        muted={muted}
        activePanel={activePanel}
        activeShopId={activeShopId}
        dockCollapsed={dockCollapsed}
        authUser={
          authUser
            ? { uid: authUser.uid, displayName: authUser.displayName, email: authUser.email }
            : null
        }
        authBusy={authBusy}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onToggleDock={() => setDockCollapsed((prev) => !prev)}
        onToggleMute={() => {
          const next = !muted;
          setMuted(next);
          setAudioMuted(next);
        }}
        onOpenPanel={handleOpenPanel}
        onTeleportToShop={(shopId) => {
          playPopSound();
          worldRef.current?.teleportToShop(shopId);
          setActiveShopId(shopId);
        }}
        onAddToCart={handleAddToCart}
        onUpdateCartQty={handleUpdateCartQty}
        onCheckout={handleCheckout}
        onSearchSignal={handleSearchSignal}
        onDispatchSmartDrop={(item) =>
          dispatchOrder(
            [
              {
                itemId: item.id,
                name: item.name,
                price: item.price,
                quantity: 1,
                shopId: item.shopId,
              },
            ],
            true
          )
        }
        onCreatePlayerItem={(payload) => void handleCreatePlayerItem(payload)}
        onSimulateNpcSale={handleSimulateNpcSale}
        onDeletePlayerItem={handleDeletePlayerItem}
        onUpdateProfile={handleUpdateProfile}
        onUpdateDockerContainers={(next: AlgoContainerNode[]) => {
          updateState((prev) => ({ ...prev, dockerContainers: next }));
          showToast('Docker virtual do algoritmo atualizada.');
        }}
        onVirtualMove={(dx, dz) => worldRef.current?.triggerVirtualMove(dx, dz)}
        activeMission={activeMission}
        telemetry={telemetry}
        rewardBanner={rewardBanner}
        onPickupMission={handlePickupMission}
        onDeliverMission={handleDeliverMission}
        onClaimMissionReward={handleClaimMissionReward}
        onCancelMission={handleCancelMission}
        onTeleportToDestination={(destId) => {
          playPopSound();
          worldRef.current?.teleportToDestination(destId);
        }}
        mpStatus={mpStatus}
        mpRoomId={mpRoomId}
        mpSelfId={mpSelfId}
        mpRooms={mpRooms}
        mpPlayers={mpPlayers}
        mpMissions={mpMissions}
        mpFeed={mpFeed}
        onSwitchRoom={(roomId) => {
          playPopSound();
          serverClaimedMissionIdRef.current = null;
          setActiveMission(null);
          mpClientRef.current?.switchRoom(roomId);
          showToast(`A mudar para ${mpRooms.find((r) => r.id === roomId)?.name ?? roomId}...`);
        }}
        onClaimSharedMission={(missionId) => {
          mpClientRef.current?.claimMission(missionId);
        }}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl text-white text-xs font-semibold shadow-xl border border-white/15 whitespace-nowrap max-w-[92vw] truncate"
          style={{ backgroundColor: 'rgba(20, 20, 19, 0.92)' }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
