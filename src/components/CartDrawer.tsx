import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, Coins, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { CartItem, Neighborhood, PaymentMethod } from '../types';
import {
  COINS_PER_1000_KZ,
  COINS_REDEEM_UNIT,
  COINS_REDEEM_VALUE,
  FREE_DELIVERY_THRESHOLD,
  formatKz,
} from '../utils/format';
import ProductVisual from './ProductVisual';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  neighborhood: Neighborhood;
  neighborhoods: Neighborhood[];
  coinsBalance: number;
  onChangeNeighborhood: (id: string) => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onClose: () => void;
  onSubmitOrder: (payload: {
    customerName: string;
    phone: string;
    address: string;
    note: string;
    paymentMethod: PaymentMethod;
    useCoins: boolean;
  }) => void;
}

export default function CartDrawer({
  open,
  items,
  neighborhood,
  neighborhoods,
  coinsBalance,
  onChangeNeighborhood,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onClose,
  onSubmitOrder,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [useCoins, setUseCoins] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('multicaixa');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setStep('cart');
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const freeDeliveryRemaining = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);
  const deliveryFee = items.length === 0 || freeDeliveryRemaining === 0 ? 0 : neighborhood.deliveryFee;

  const maxRedeemBlocks = Math.floor(coinsBalance / COINS_REDEEM_UNIT);
  const eligibleDiscount = Math.min(maxRedeemBlocks * COINS_REDEEM_VALUE, Math.floor(subtotal * 0.5));
  const canRedeemCoins = maxRedeemBlocks > 0 && subtotal >= 2000;
  const coinsDiscount = useCoins && canRedeemCoins ? eligibleDiscount : 0;

  const total = Math.max(0, subtotal + deliveryFee - coinsDiscount);
  const coinsToEarn = Math.floor(subtotal / 1000) * COINS_PER_1000_KZ;
  const progressPct = Math.min(100, (subtotal / FREE_DELIVERY_THRESHOLD) * 100);

  const handleCheckoutSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setError('Indique o seu nome para a entrega.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 9) {
      setError('Indique um número de telemóvel válido em Angola (9 dígitos).');
      return;
    }
    if (address.trim().length < 5) {
      setError('Indique a rua, prédio ou ponto de referência em ' + neighborhood.name + '.');
      return;
    }
    setError('');
    onSubmitOrder({
      customerName: customerName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      note: note.trim(),
      paymentMethod,
      useCoins: useCoins && canRedeemCoins,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Cesto de compras O Bega"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#FAFAF8] h-full flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 h-16 bg-white border-b border-black/[0.07] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  setStep('cart');
                  setError('');
                }}
                className="w-8 h-8 rounded-lg hover:bg-black/5 flex items-center justify-center cursor-pointer"
                aria-label="Voltar ao cesto"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-display text-lg font-bold text-[#141413]">
              {step === 'cart' ? 'O seu cesto' : 'Confirmar entrega'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg hover:bg-black/5 text-[#57534E] hover:text-[#141413] flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Fechar cesto"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#F2F0EB] flex items-center justify-center text-[#78716C] mb-4">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#141413]">O cesto está vazio</h3>
            <p className="mt-2 text-sm text-[#57534E] max-w-xs">
              Adicione frescos do BegaMart, uma refeição quente ou essenciais de farmácia para receber em minutos.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 px-5 py-2.5 rounded-lg bg-[#141413] text-white text-sm font-semibold hover:bg-black/85 transition-colors cursor-pointer"
            >
              Continuar a explorar
            </button>
          </div>
        ) : step === 'cart' ? (
          <>
            <div className="px-5 py-3.5 bg-white border-b border-black/[0.06] shrink-0">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-[#44403C]">
                  {freeDeliveryRemaining > 0 ? (
                    <>
                      Faltam <strong className="tabular-nums text-[#141413]">{formatKz(freeDeliveryRemaining)}</strong> para entrega grátis
                    </>
                  ) : (
                    <strong className="text-[#166534]">Entrega grátis desbloqueada</strong>
                  )}
                </span>
                <span className="tabular-nums text-[#78716C]">{Math.round(progressPct)}%</span>
              </div>
              <div className="h-1.5 w-full bg-[#EFECE6] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#FF5A00] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {items.map((item) => (
                <div
                  key={item.key}
                  className="flex gap-3 bg-white p-3 rounded-xl border border-black/[0.06]"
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

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#141413] truncate">{item.name}</p>
                        <p className="text-xs text-[#78716C] truncate">
                          {item.store}
                          {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.key)}
                        className="text-[#A8A29E] hover:text-[#B91C1C] transition-colors cursor-pointer p-1"
                        aria-label={`Remover ${item.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between">
                      <span className="text-sm font-bold text-[#141413] tabular-nums">
                        {formatKz(item.unitPrice * item.quantity)}
                      </span>
                      <div className="inline-flex items-center border border-black/12 rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, -1)}
                          className="w-7 h-7 rounded flex items-center justify-center hover:bg-black/5 cursor-pointer"
                          aria-label="Diminuir"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="min-w-[22px] text-center text-xs font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, 1)}
                          className="w-7 h-7 rounded flex items-center justify-center hover:bg-black/5 cursor-pointer"
                          aria-label="Aumentar"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              <div className="pt-2 flex items-center justify-between">
                <span className="text-xs text-[#78716C]">
                  Bairro: <strong className="text-[#141413]">{neighborhood.name}</strong> · {neighborhood.etaMinutes} min
                </span>
                <button
                  type="button"
                  onClick={onClearCart}
                  className="text-xs font-medium text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                >
                  Limpar cesto
                </button>
              </div>
            </div>

            <div className="p-5 bg-white border-t border-black/[0.07] space-y-3 shrink-0">
              {canRedeemCoins && (
                <button
                  type="button"
                  onClick={() => setUseCoins((prev) => !prev)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    useCoins
                      ? 'bg-[#FFF7ED] border-[#FF5A00]/40 text-[#9A3412]'
                      : 'bg-[#FAFAF8] border-black/10 text-[#44403C] hover:border-black/25'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 text-xs font-medium">
                    <Coins className="w-4 h-4 text-[#FF5A00]" />
                    Usar Bega Coins ({coinsBalance} disponíveis)
                  </span>
                  <span className="text-xs font-bold tabular-nums">
                    {useCoins ? `−${formatKz(eligibleDiscount)}` : 'Aplicar'}
                  </span>
                </button>
              )}

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-[#57534E]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatKz(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#57534E]">
                  <span>Entrega ({neighborhood.name})</span>
                  <span className="tabular-nums">
                    {deliveryFee === 0 ? 'Grátis' : formatKz(deliveryFee)}
                  </span>
                </div>
                {coinsDiscount > 0 && (
                  <div className="flex justify-between text-[#166534] font-medium">
                    <span>Desconto Bega Coins</span>
                    <span className="tabular-nums">−{formatKz(coinsDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-black/[0.07] font-bold text-[#141413] text-base">
                  <span>Total</span>
                  <span className="tabular-nums">{formatKz(total)}</span>
                </div>
                <p className="text-[11px] text-[#78716C] tabular-nums">
                  Ganha +{coinsToEarn} Bega Coins neste pedido.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full h-12 rounded-xl bg-[#FF5A00] hover:bg-[#E54E00] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Avançar para entrega
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleCheckoutSubmit} className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {error && (
                <p className="p-3 rounded-lg bg-[#FEF2F2] text-[#B91C1C] text-xs font-medium border border-[#B91C1C]/15">
                  {error}
                </p>
              )}

              <div>
                <label htmlFor="checkout-name" className="block text-xs font-semibold text-[#141413] mb-1.5">
                  Nome completo
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ex: Ana Paula Silva"
                  className="w-full h-11 px-3.5 rounded-lg bg-white border border-black/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF5A00]"
                />
              </div>

              <div>
                <label htmlFor="checkout-phone" className="block text-xs font-semibold text-[#141413] mb-1.5">
                  Telemóvel (Angola)
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+244 923 000 000"
                  className="w-full h-11 px-3.5 rounded-lg bg-white border border-black/15 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FF5A00]"
                />
              </div>

              <div>
                <label htmlFor="checkout-zone" className="block text-xs font-semibold text-[#141413] mb-1.5">
                  Bairro em Luanda
                </label>
                <select
                  id="checkout-zone"
                  value={neighborhood.id}
                  onChange={(e) => onChangeNeighborhood(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-white border border-black/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF5A00]"
                >
                  {neighborhoods.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name} ({n.zone}) · {n.etaMinutes} min · {formatKz(n.deliveryFee)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="checkout-address" className="block text-xs font-semibold text-[#141413] mb-1.5">
                  Morada e ponto de referência
                </label>
                <input
                  id="checkout-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Rua, nº do prédio, apartamento ou referência"
                  className="w-full h-11 px-3.5 rounded-lg bg-white border border-black/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF5A00]"
                />
              </div>

              <div>
                <p className="text-xs font-semibold text-[#141413] mb-2">Método de pagamento</p>
                <div className="space-y-2">
                  {(
                    [
                      { id: 'multicaixa', label: 'Multicaixa Express', desc: 'Referência rápida na app do seu banco' },
                      { id: 'entrega', label: 'Pagamento na entrega', desc: 'TPA portátil ou numerário com o estafeta' },
                      { id: 'carteira', label: 'Carteira Bega', desc: 'Débito imediato com reembolso ágil' },
                    ] as const
                  ).map((opt) => {
                    const selected = paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentMethod(opt.id)}
                        className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-white border-[#FF5A00] ring-1 ring-[#FF5A00]/25'
                            : 'bg-white border-black/10 hover:border-black/25'
                        }`}
                      >
                        <p className="text-sm font-semibold text-[#141413]">{opt.label}</p>
                        <p className="text-xs text-[#78716C] mt-0.5">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="checkout-note" className="block text-xs font-semibold text-[#141413] mb-1.5">
                  Nota para o estafeta (opcional)
                </label>
                <textarea
                  id="checkout-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ex: Ligar ao chegar ao portão principal"
                  className="w-full p-3 rounded-lg bg-white border border-black/15 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#FF5A00]"
                />
              </div>
            </div>

            <div className="p-5 bg-white border-t border-black/[0.07] space-y-3 shrink-0">
              <div className="flex justify-between items-center text-sm font-bold text-[#141413]">
                <span>Total a pagar</span>
                <span className="tabular-nums text-base">{formatKz(total)}</span>
              </div>
              <button
                type="submit"
                className="w-full h-12 rounded-xl bg-[#FF5A00] hover:bg-[#E54E00] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Confirmar pedido · <span className="tabular-nums">{formatKz(total)}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
