import { useEffect, useState } from 'react';
import { Check, Clock, Heart, Minus, Plus, Star, X } from 'lucide-react';
import { Product } from '../types';
import { formatKz } from '../utils/format';
import ProductVisual from './ProductVisual';

interface ProductModalProps {
  product: Product | null;
  isFavorite: boolean;
  onToggleFavorite: (productId: string) => void;
  onClose: () => void;
  onAdd: (product: Product, quantity: number, variantLabel?: string, priceDelta?: number) => void;
}

export default function ProductModal({
  product,
  isFavorite,
  onToggleFavorite,
  onClose,
  onAdd,
}: ProductModalProps) {
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setSelectedVariantIdx(0);
    setQty(1);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const activeVariant = product.variants?.[selectedVariantIdx];
  const unitPrice = product.price + (activeVariant?.priceDelta ?? 0);
  const totalPrice = unitPrice * qty;

  const handleConfirm = () => {
    onAdd(product, qty, activeVariant?.label, activeVariant?.priceDelta ?? 0);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-2xl overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-2 max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[420px] bg-[#F2F0EB]">
          <ProductVisual
            image={product.image}
            alt={product.name}
            motif={product.artMotif}
            tone={product.artTone}
            ink={product.artInk}
            label={product.artLabel}
          />
          <button
            type="button"
            onClick={onClose}
            className="md:hidden absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 text-[#141413] flex items-center justify-center shadow-sm cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 flex flex-col overflow-y-auto">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-[#57534E]">
              <span>{product.store}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                {product.etaMinutes} min
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums text-[#141413] font-medium">
                <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                {product.rating.toFixed(1)}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="hidden md:flex w-8 h-8 rounded-full hover:bg-black/5 text-[#57534E] hover:text-[#141413] items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="Fechar detalhes"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h2
            id="product-modal-title"
            className="mt-2 font-display text-2xl font-bold text-[#141413] leading-tight"
          >
            {product.name}
          </h2>
          <p className="mt-1 text-sm text-[#78716C]">{product.unit}</p>

          <p className="mt-4 text-sm text-[#44403C] leading-relaxed">{product.description}</p>

          {product.variants && product.variants.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-semibold text-[#141413] mb-2">Escolha a opção</p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant, idx) => {
                  const selected = idx === selectedVariantIdx;
                  const vPrice = product.price + variant.priceDelta;
                  return (
                    <button
                      key={variant.label}
                      type="button"
                      onClick={() => setSelectedVariantIdx(idx)}
                      className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-[#141413] text-white border-[#141413]'
                          : 'bg-white text-[#44403C] border-black/15 hover:border-black/35'
                      }`}
                    >
                      {variant.label} · <span className="tabular-nums">{formatKz(vPrice)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <ul className="mt-5 space-y-2 border-t border-black/[0.07] pt-4">
            {product.highlights.map((item) => (
              <li key={item} className="flex items-start gap-2 text-xs text-[#44403C]">
                <Check className="w-3.5 h-3.5 text-[#FF5A00] mt-0.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-auto pt-6 flex items-center gap-3">
            <div className="inline-flex items-center border border-black/15 rounded-lg p-1 shrink-0">
              <button
                type="button"
                onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                className="w-9 h-9 rounded-md flex items-center justify-center hover:bg-black/5 cursor-pointer"
                aria-label="Diminuir quantidade"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="min-w-[28px] text-center text-sm font-bold tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((prev) => prev + 1)}
                className="w-9 h-9 rounded-md flex items-center justify-center hover:bg-black/5 cursor-pointer"
                aria-label="Aumentar quantidade"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleConfirm}
              className="flex-1 h-11 px-4 rounded-lg bg-[#FF5A00] hover:bg-[#E54E00] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap truncate"
            >
              Adicionar · <span className="tabular-nums">{formatKz(totalPrice)}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(product.id)}
              className={`w-11 h-11 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isFavorite
                  ? 'border-[#FF5A00]/40 bg-[#FF5A00]/10 text-[#FF5A00]'
                  : 'border-black/15 text-[#57534E] hover:text-[#141413]'
              }`}
              aria-label={isFavorite ? 'Remover dos favoritos' : 'Guardar nos favoritos'}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
