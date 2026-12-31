import { Bike, CheckCircle2, Coins, Heart, RotateCcw, ShoppingBag } from 'lucide-react';
import { Order, Product } from '../types';
import { ORDER_STAGES, formatKz, formatShortDate, getPaymentLabel } from '../utils/format';
import ProductVisual from './ProductVisual';

interface OrdersViewProps {
  orders: Order[];
  favorites: Product[];
  coinsBalance: number;
  onAdvanceOrderStage: (orderId: string) => void;
  onReorder: (order: Order) => void;
  onOpenProduct: (product: Product) => void;
  onBrowseCatalog: () => void;
}

export default function OrdersView({
  orders,
  favorites,
  coinsBalance,
  onAdvanceOrderStage,
  onReorder,
  onOpenProduct,
  onBrowseCatalog,
}: OrdersViewProps) {
  const activeOrder = orders.find((o) => o.stage < 3);
  const pastOrders = orders.filter((o) => o.id !== activeOrder?.id);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-black/[0.07] pb-8">
        <div>
          <p className="text-xs font-semibold text-[#FF5A00]">A sua conta O Bega</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#141413]">
            Pedidos e favoritos
          </h1>
          <p className="mt-2 text-sm text-[#57534E] max-w-xl">
            Acompanhe as suas entregas em tempo real, consulte recibos anteriores e reutilize os seus Bega Coins.
          </p>
        </div>

        <div className="bg-white border border-black/[0.08] rounded-xl px-5 py-4 flex items-center gap-4 shrink-0">
          <div className="w-11 h-11 rounded-lg bg-[#FFF4ED] text-[#FF5A00] flex items-center justify-center">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#57534E]">Saldo Bega Coins</p>
            <p className="font-display text-2xl font-bold text-[#141413] tabular-nums">
              {coinsBalance}
            </p>
            <p className="text-[11px] text-[#78716C] tabular-nums">
              100 coins = {formatKz(1000)} de desconto
            </p>
          </div>
        </div>
      </div>

      {activeOrder && (
        <section className="bg-white rounded-2xl border border-black/[0.08] p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div>
              <p className="text-xs text-[#FF5A00] font-semibold">
                Pedido ativo · {activeOrder.id}
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#141413]">
                {ORDER_STAGES[activeOrder.stage].title}
              </h2>
              <p className="mt-1 text-sm text-[#57534E]">
                {ORDER_STAGES[activeOrder.stage].description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="text-left lg:text-right">
                <p className="text-xs text-[#78716C]">Previsão de chegada</p>
                <p className="font-display text-xl font-bold text-[#141413] tabular-nums">
                  {Math.max(4, activeOrder.etaMinutes - activeOrder.stage * 5)} min
                </p>
              </div>
              <button
                type="button"
                onClick={() => onAdvanceOrderStage(activeOrder.id)}
                className="px-4 py-2 rounded-lg bg-[#F2F0EB] hover:bg-[#141413] text-[#141413] hover:text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Avançar estado
              </button>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-4 gap-4">
            {ORDER_STAGES.map((stage, idx) => {
              const reached = idx <= activeOrder.stage;
              const current = idx === activeOrder.stage;
              return (
                <div key={stage.title} className="space-y-2">
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      reached ? 'bg-[#FF5A00]' : 'bg-[#EFECE6]'
                    }`}
                  />
                  <p
                    className={`text-xs font-semibold ${
                      current ? 'text-[#FF5A00]' : reached ? 'text-[#141413]' : 'text-[#A8A29E]'
                    }`}
                  >
                    {idx + 1}. {stage.title}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-8 pt-6 border-t border-black/[0.07] grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
            <div className="flex items-start gap-3">
              <Bike className="w-4 h-4 text-[#FF5A00] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-[#78716C]">Estafeta atribuído</p>
                <p className="font-semibold text-[#141413]">{activeOrder.riderName}</p>
                <p className="text-xs text-[#57534E]">{activeOrder.riderVehicle}</p>
              </div>
            </div>

            <div>
              <p className="text-xs text-[#78716C]">Morada de entrega</p>
              <p className="font-semibold text-[#141413]">{activeOrder.neighborhood}</p>
              <p className="text-xs text-[#57534E]">{activeOrder.address}</p>
            </div>

            <div>
              <p className="text-xs text-[#78716C]">Total pago</p>
              <p className="font-semibold text-[#141413] tabular-nums">{formatKz(activeOrder.total)}</p>
              <p className="text-xs text-[#57534E]">{getPaymentLabel(activeOrder.paymentMethod)}</p>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-black/[0.06] flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#57534E]">
            {activeOrder.items.map((item) => (
              <span key={item.key}>
                <strong className="text-[#141413] tabular-nums">{item.quantity}x</strong> {item.name}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#141413]">Histórico de pedidos</h2>

        {orders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-black/[0.07] p-10 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#F2F0EB] text-[#78716C] flex items-center justify-center mx-auto mb-3">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <p className="font-display text-lg font-bold text-[#141413]">Ainda não fez nenhum pedido</p>
            <p className="mt-1 text-sm text-[#57534E]">
              Assim que confirmar uma compra, o acompanhamento ao vivo e o recibo aparecem aqui.
            </p>
            <button
              type="button"
              onClick={onBrowseCatalog}
              className="mt-5 px-5 py-2.5 rounded-lg bg-[#FF5A00] hover:bg-[#E54E00] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Explorar catálogo
            </button>
          </div>
        ) : pastOrders.length === 0 ? (
          <p className="text-sm text-[#57534E]">O seu pedido atual está em acompanhamento acima.</p>
        ) : (
          <div className="divide-y divide-black/[0.07] bg-white rounded-2xl border border-black/[0.07]">
            {pastOrders.map((order) => (
              <div
                key={order.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                    <span className="font-semibold text-[#141413] tabular-nums">{order.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDate(order.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#166534] font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Entregue
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#141413]">
                    {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                  </p>
                  <p className="text-xs text-[#78716C]">
                    {order.neighborhood} · {getPaymentLabel(order.paymentMethod)}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-sm font-bold text-[#141413] tabular-nums">
                    {formatKz(order.total)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onReorder(order)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F2F0EB] hover:bg-[#141413] text-[#141413] hover:text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Pedir novamente
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Heart className="w-4 h-4 text-[#FF5A00]" />
          <h2 className="font-display text-2xl font-bold text-[#141413]">Favoritos guardados</h2>
        </div>

        {favorites.length === 0 ? (
          <p className="text-sm text-[#57534E]">
            Toque no coração em qualquer produto ou refeição para o guardar nesta lista rápida.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {favorites.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenProduct(item)}
                className="flex items-center gap-4 p-3 rounded-xl bg-white border border-black/[0.07] hover:border-black/20 text-left transition-colors cursor-pointer"
              >
                <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-[#F2F0EB]">
                  <ProductVisual
                    image={item.image}
                    alt={item.name}
                    motif={item.artMotif}
                    tone={item.artTone}
                    ink={item.artInk}
                    compact
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-[#78716C] truncate">{item.store}</p>
                  <p className="text-sm font-semibold text-[#141413] truncate">{item.name}</p>
                  <p className="text-sm font-bold text-[#FF5A00] tabular-nums mt-0.5">
                    {formatKz(item.price)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
