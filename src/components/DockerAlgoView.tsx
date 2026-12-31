import { FormEvent, useState } from 'react';
import {
  ArrowRight,
  Box,
  Cpu,
  Globe,
  Link2,
  Play,
  Plus,
  Power,
  Search,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  Unlink,
} from 'lucide-react';
import { AlgoContainerKind, AlgoContainerNode, GameStoreState, ShopId } from '../game/types';
import { SHOPS, buildContainerApiResponse, isSafeExternalHttpsUrl } from '../game/state';

interface DockerAlgoViewProps {
  containers: AlgoContainerNode[];
  stateForPreview: GameStoreState;
  theme: 'light' | 'dark';
  onChangeContainers: (next: AlgoContainerNode[]) => void;
  onSaveGlobal?: () => void;
  saveLabel?: string;
}

function ContainerIcon({ kind }: { kind: AlgoContainerKind }) {
  switch (kind) {
    case 'pesquisa':
      return <Search className="w-4 h-4" />;
    case 'banca':
      return <Store className="w-4 h-4" />;
    case 'compras':
      return <ShoppingBag className="w-4 h-4" />;
    case 'motor':
      return <Cpu className="w-4 h-4" />;
    case 'entrega':
      return <Truck className="w-4 h-4" />;
    default:
      return <Globe className="w-4 h-4" />;
  }
}

const EXTERNAL_CACHE_TTL_MS = 60_000;
const externalApiCache = new Map<string, { expiresAt: number; payload: { httpStatus: number; sample: string } }>();

export default function DockerAlgoView({
  containers,
  stateForPreview,
  theme,
  onChangeContainers,
  onSaveGlobal,
  saveLabel = 'Guardar Docker na nuvem',
}: DockerAlgoViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [apiResponse, setApiResponse] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Add custom container form
  const [newName, setNewName] = useState('');
  const [newEndpoint, setNewEndpoint] = useState('/api/ofertas');
  const [newMode, setNewMode] = useState<'interno' | 'api-externa'>('interno');
  const [newExternalUrl, setNewExternalUrl] = useState('');
  const [newExternalUrlError, setNewExternalUrlError] = useState<string | null>(null);
  const [newShopId, setNewShopId] = useState<ShopId>('burger');
  const [newWeight, setNewWeight] = useState(4);

  const isDark = theme === 'dark';
  const motorNode = containers.find((c) => c.kind === 'motor');
  const deliveryNode = containers.find((c) => c.kind === 'entrega');

  const cardBg = isDark
    ? 'bg-[#0B0F17] border-slate-800 text-slate-100'
    : 'bg-white border-black/[0.08] text-[#141413]';
  const mutedText = isDark ? 'text-slate-400' : 'text-[#78716C]';
  const inputCls = isDark
    ? 'h-9 px-3 rounded-lg bg-[#111827] border border-slate-700 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500'
    : 'h-9 px-3 rounded-lg bg-white border border-black/15 text-xs text-[#141413] focus:outline-none focus:ring-2 focus:ring-[#FF5A00]';

  const toggleEnabled = (id: string) => {
    onChangeContainers(
      containers.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c))
    );
  };

  const updateWeight = (id: string, weight: number) => {
    onChangeContainers(
      containers.map((c) => (c.id === id ? { ...c, weight } : c))
    );
  };

  const toggleConnection = (sourceId: string, targetId: string) => {
    onChangeContainers(
      containers.map((c) => {
        if (c.id !== sourceId) return c;
        const exists = c.connectsTo.includes(targetId);
        return {
          ...c,
          connectsTo: exists
            ? c.connectsTo.filter((x) => x !== targetId)
            : [...c.connectsTo, targetId],
        };
      })
    );
  };

  const handleDelete = (id: string) => {
    onChangeContainers(
      containers
        .filter((c) => c.id !== id)
        .map((c) => ({ ...c, connectsTo: c.connectsTo.filter((x) => x !== id) }))
    );
    if (selectedId === id) {
      setSelectedId(null);
      setApiResponse(null);
    }
  };

  const handleAddApp = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || containers.length >= 12) return;
    const trimmedExternalUrl = newExternalUrl.trim();
    if (newMode === 'api-externa' && trimmedExternalUrl && !isSafeExternalHttpsUrl(trimmedExternalUrl)) {
      setNewExternalUrlError('Use um URL público HTTPS válido (endereços locais ou privados não são permitidos).');
      return;
    }
    setNewExternalUrlError(null);
    const slug = newName
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 24);
    const id = `app-${slug || 'custom'}-${Date.now().toString().slice(-3)}`;
    const safeEndpoint = newEndpoint.trim().startsWith('/')
      ? newEndpoint.trim().slice(0, 80)
      : `/${newEndpoint.trim().slice(0, 79)}`;

    const created: AlgoContainerNode = {
      id,
      name: newName.trim().slice(0, 48),
      kind: 'api-custom',
      endpoint: safeEndpoint || '/api/custom',
      mode: newMode,
      enabled: true,
      weight: newWeight,
      connectsTo: motorNode ? [motorNode.id] : [],
      targetShopId: newShopId,
      externalUrl: newMode === 'api-externa' && isSafeExternalHttpsUrl(trimmedExternalUrl)
        ? trimmedExternalUrl
        : undefined,
      description:
        newMode === 'api-externa'
          ? 'Conector API externa ligado ao motor de recomendação.'
          : `App-objeto que impulsiona ${SHOPS.find((s) => s.id === newShopId)?.name ?? newShopId}.`,
    };
    onChangeContainers([...containers, created]);
    setNewName('');
    setNewEndpoint('/api/ofertas');
    setNewExternalUrl('');
    setNewExternalUrlError(null);
    setShowAddForm(false);
  };

  const handleTestApi = async (node: AlgoContainerNode) => {
    setSelectedId(node.id);
    setTestingId(node.id);
    const previewState: GameStoreState = { ...stateForPreview, dockerContainers: containers };
    const localResult = buildContainerApiResponse(node, previewState);

    if (node.mode === 'api-externa' && node.externalUrl) {
      if (!isSafeExternalHttpsUrl(node.externalUrl)) {
        setApiResponse(
          JSON.stringify(
            {
              ...localResult,
              externalCall: {
                url: node.externalUrl,
                error: 'URL bloqueado por segurança: use apenas HTTPS público.',
              },
            },
            null,
            2
          )
        );
        setTestingId(null);
        return;
      }

      const cached = externalApiCache.get(node.externalUrl);
      if (cached && cached.expiresAt > Date.now()) {
        setApiResponse(
          JSON.stringify(
            {
              ...localResult,
              externalCall: {
                url: node.externalUrl,
                cache: 'HIT',
                ...cached.payload,
              },
            },
            null,
            2
          )
        );
        setTestingId(null);
        return;
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 3000);
      try {
        const res = await fetch(node.externalUrl, { method: 'GET', signal: controller.signal });
        if (res.url && !isSafeExternalHttpsUrl(res.url)) {
          setApiResponse(
            JSON.stringify(
              {
                ...localResult,
                externalCall: {
                  url: node.externalUrl,
                  error: 'Redirecionamento bloqueado por segurança: destino não é HTTPS público.',
                },
              },
              null,
              2
            )
          );
          return;
        }
        const text = (await res.text()).slice(0, 400);
        const payload = { httpStatus: res.status, sample: text };
        if (externalApiCache.size > 30) externalApiCache.clear();
        externalApiCache.set(node.externalUrl, {
          expiresAt: Date.now() + EXTERNAL_CACHE_TTL_MS,
          payload,
        });
        setApiResponse(
          JSON.stringify(
            {
              ...localResult,
              externalCall: {
                url: node.externalUrl,
                cache: 'MISS',
                ...payload,
              },
            },
            null,
            2
          )
        );
      } catch (err) {
        const isTimeout = err instanceof Error && err.name === 'AbortError';
        setApiResponse(
          JSON.stringify(
            {
              ...localResult,
              externalCall: {
                url: node.externalUrl,
                error: isTimeout
                  ? 'Tempo limite excedido (3s) — container protegido contra latência.'
                  : err instanceof Error
                    ? err.message
                    : 'Falha na chamada externa (CORS ou rede).',
              },
            },
            null,
            2
          )
        );
      } finally {
        window.clearTimeout(timeoutId);
        setTestingId(null);
      }
      return;
    }

    setApiResponse(JSON.stringify(localResult, null, 2));
    setTestingId(null);
  };

  const inputApps = containers.filter((c) => c.kind !== 'motor' && c.kind !== 'entrega');
  const activeInputsCount = inputApps.filter(
    (c) => c.enabled && (!motorNode || c.connectsTo.includes(motorNode.id))
  ).length;
  const deliveryReady = Boolean(
    motorNode?.enabled && deliveryNode?.enabled && motorNode.connectsTo.includes(deliveryNode.id)
  );

  return (
    <div className="space-y-4">
      {/* Compact Pipeline Header */}
      <div
        className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
          isDark ? 'bg-[#0B0F17] border-slate-800' : 'bg-[#F2F0EB] border-black/[0.06]'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${
              isDark ? 'bg-slate-800 text-amber-300' : 'bg-white text-[#141413]'
            }`}
          >
            <Box className="w-3.5 h-3.5 text-[#FF5A00]" />
            <span>{activeInputsCount}/{inputApps.length} Apps ativos</span>
          </span>
          <ArrowRight className={`w-3.5 h-3.5 ${mutedText}`} />
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${
              motorNode?.enabled
                ? isDark
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-emerald-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-black/10 text-[#57534E]'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>{motorNode?.enabled ? 'Motor ativo' : 'Motor parado'}</span>
          </span>
          <ArrowRight className={`w-3.5 h-3.5 ${mutedText}`} />
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${
              deliveryReady
                ? isDark
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-[#FF5A00] text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-black/10 text-[#57534E]'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>{deliveryReady ? 'Moto ligada' : 'Moto desligada'}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              isDark
                ? 'bg-slate-800 hover:bg-slate-700 text-white'
                : 'bg-[#141413] hover:bg-[#FF5A00] text-white'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo App-Objeto</span>
          </button>
          {onSaveGlobal && (
            <button
              type="button"
              onClick={onSaveGlobal}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              {saveLabel}
            </button>
          )}
        </div>
      </div>

      {/* Add Custom App / API Form */}
      {showAddForm && (
        <form onSubmit={handleAddApp} className={`p-4 rounded-xl border space-y-3 ${cardBg}`}>
          <p className="font-display font-bold text-sm">Criar novo App-Objeto na Docker virtual</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nome (ex: App Ofertas Burger)"
              className={inputCls}
            />
            <input
              type="text"
              value={newEndpoint}
              onChange={(e) => setNewEndpoint(e.target.value)}
              placeholder="Endpoint (ex: /api/ofertas)"
              className={inputCls}
            />
            <select
              value={newShopId}
              onChange={(e) => setNewShopId(e.target.value as ShopId)}
              className={inputCls}
            >
              {SHOPS.map((s) => (
                <option key={s.id} value={s.id}>
                  Impulsionar: {s.name}
                </option>
              ))}
            </select>
            <select
              value={newMode}
              onChange={(e) => setNewMode(e.target.value as 'interno' | 'api-externa')}
              className={inputCls}
            >
              <option value="interno">App interno (JSON local)</option>
              <option value="api-externa">API externa (HTTPS GET)</option>
            </select>
          </div>
          {newMode === 'api-externa' && (
            <div className="space-y-1">
              <input
                type="url"
                value={newExternalUrl}
                onChange={(e) => {
                  setNewExternalUrl(e.target.value);
                  if (newExternalUrlError) setNewExternalUrlError(null);
                }}
                placeholder="https://api.exemplo.com/dados.json"
                className={`w-full ${inputCls}`}
              />
              {newExternalUrlError && (
                <p className="text-[11px] font-medium text-rose-500">{newExternalUrlError}</p>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className={`inline-flex items-center gap-2 text-xs ${mutedText}`}>
              <span>Peso inicial:</span>
              <input
                type="range"
                min={1}
                max={10}
                value={newWeight}
                onChange={(e) => setNewWeight(Number(e.target.value))}
                className="w-24 accent-[#FF5A00]"
              />
              <span className="font-bold tabular-nums">{newWeight}</span>
            </label>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-[#FF5A00] hover:bg-[#E54E00] text-white text-xs font-bold cursor-pointer"
            >
              Adicionar container
            </button>
          </div>
        </form>
      )}

      {/* Container Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {containers.map((node) => {
          const isMotor = node.kind === 'motor';
          const isDelivery = node.kind === 'entrega';
          const linkTargetId = isMotor ? deliveryNode?.id : motorNode?.id;
          const isConnected = linkTargetId ? node.connectsTo.includes(linkTargetId) : true;
          const activeLook = node.enabled && (isDelivery || isConnected);

          return (
            <div
              key={node.id}
              className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-3 ${cardBg} ${
                !node.enabled ? 'opacity-65' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      activeLook
                        ? 'bg-[#FF5A00]/15 text-[#FF5A00]'
                        : isDark
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-black/5 text-[#78716C]'
                    }`}
                  >
                    <ContainerIcon kind={node.kind} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm truncate">{node.name}</p>
                    <p className={`text-[11px] font-mono truncate ${mutedText}`}>
                      {node.endpoint}
                      {node.mode === 'api-externa' ? ' · externa' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleEnabled(node.id)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      node.enabled
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : isDark
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-black/10 text-[#57534E]'
                    }`}
                    title={node.enabled ? 'Parar container' : 'Iniciar container'}
                  >
                    <Power className="w-3 h-3" />
                    <span>{node.enabled ? 'ON' : 'OFF'}</span>
                  </button>
                  {node.kind === 'api-custom' && (
                    <button
                      type="button"
                      onClick={() => handleDelete(node.id)}
                      className="p-1 rounded text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      aria-label={`Remover ${node.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <p className={`text-xs leading-relaxed ${mutedText}`}>{node.description}</p>

              {!isMotor && !isDelivery && (
                <div className="flex items-center gap-2 text-xs">
                  <span className={mutedText}>Peso</span>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    value={node.weight}
                    onChange={(e) => updateWeight(node.id, Number(e.target.value))}
                    className="flex-1 accent-[#FF5A00]"
                  />
                  <span className="font-bold tabular-nums w-5 text-right">{node.weight}</span>
                </div>
              )}

              <div
                className={`flex flex-wrap items-center justify-between gap-2 pt-2 border-t ${
                  isDark ? 'border-slate-800' : 'border-black/[0.06]'
                }`}
              >
                {linkTargetId && !isDelivery ? (
                  <button
                    type="button"
                    onClick={() => toggleConnection(node.id, linkTargetId)}
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-md cursor-pointer ${
                      isConnected
                        ? isDark
                          ? 'bg-blue-500/15 text-blue-300'
                          : 'bg-blue-50 text-blue-700'
                        : isDark
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-black/5 text-[#78716C]'
                    }`}
                  >
                    {isConnected ? <Link2 className="w-3 h-3" /> : <Unlink className="w-3 h-3" />}
                    <span>
                      {isConnected
                        ? isMotor
                          ? 'Ligado à Entrega'
                          : 'Ligado ao Motor'
                        : 'Desconectado'}
                    </span>
                  </button>
                ) : (
                  <span className={`text-[11px] ${mutedText}`}>Saída final do fluxo</span>
                )}

                <button
                  type="button"
                  onClick={() => void handleTestApi(node)}
                  disabled={testingId === node.id}
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md cursor-pointer ${
                    isDark
                      ? 'bg-slate-800 hover:bg-slate-700 text-amber-300'
                      : 'bg-[#F2F0EB] hover:bg-[#141413] hover:text-white text-[#141413]'
                  }`}
                >
                  <Play className="w-3 h-3" />
                  <span>{testingId === node.id ? 'A chamar...' : 'Testar API'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live API Response Preview */}
      {apiResponse && (
        <div className="p-3.5 rounded-xl bg-[#0F172A] border border-slate-700 text-slate-100 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-amber-300 font-semibold">
            <span>
              Resposta JSON · {containers.find((c) => c.id === selectedId)?.endpoint ?? '/api'}
            </span>
            <button
              type="button"
              onClick={() => setApiResponse(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              Fechar
            </button>
          </div>
          <pre className="text-[11px] font-mono overflow-x-auto leading-relaxed text-emerald-300">
            {apiResponse}
          </pre>
        </div>
      )}
    </div>
  );
}
