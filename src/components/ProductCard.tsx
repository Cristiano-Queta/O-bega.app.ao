import { Heart, Minus, Plus } from 'lucide-react';
import { Product } from '../types';
import { formatKz } from '../utils/format';
import ProductVisual from './ProductVisual';

interface ProductCardProps {
  product: Product;
  quantity: number;
  isFavorite: boolean;
  onToggleFavorite: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
  onDecrement: (productId: string) => void;
  onOpenDetail: (product: Product) => void;
}

export default function ProductCard({
  product,
  quantity,
  isFavorite,
  onToggleFavorite,
  onQuickAdd,
  onDecrement,
  onOpenDetail,
}: ProductCardProps) {
  return (
    <article className="group flex flex-col bg-white rounded-xl border border-black/[0.07] overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F2F0EB]">
        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="block w-full h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF5A00]"
          aria-label={`Ver detalhes de ${product.name}`}
        >
          <ProductVisual
            image={product.image}
            alt={product.name}
            motif={product.artMotif}
            tone={product.artTone}
            ink={product.artInk}
            label={product.artLabel}
            className="transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={() => onToggleFavorite(product.id)}
          className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer bg-white/90 hover:bg-white shadow-sm ${
            isFavorite ? 'text-[#FF5A00]' : 'text-[#57534E] hover:text-[#141413]'
          }`}
          aria-label={isFavorite ? `Remover ${product.name} dos favoritos` : `Guardar ${product.name} nos favoritos`}
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center gap-1.5 text-xs text-[#57534E]">
          <span className="truncate">{product.store}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums whitespace-nowrap shrink-0">{product.etaMinutes} min</span>
          {product.tag && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#C2410C] font-medium whitespace-nowrap shrink-0">{product.tag}</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="mt-1.5 text-left font-display text-base font-bold text-[#141413] leading-snug hover:text-[#FF5A00] transition-colors cursor-pointer line-clamp-2"
        >
          {product.name}
        </button>

        <p className="mt-1 text-xs text-[#78716C]">{product.unit}</p>

        <div className="mt-auto pt-4 flex items-center justify-between gap-3">
          <span className="text-[15px] font-bold text-[#141413] tabular-nums whitespace-nowrap">
            {formatKz(product.price)}
          </span>

          {quantity > 0 ? (
            <div className="inline-flex items-center gap-1 rounded-lg bg-[#141413] text-white p-0.5">
              <button
                type="button"
                onClick={() => onDecrement(product.id)}
                className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-white/15 transition-colors cursor-pointer"
                aria-label={`Diminuir quantidade de ${product.name}`}
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="min-w-[20px] text-center text-xs font-bold tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => onQuickAdd(product)}
                className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-white/15 transition-colors cursor-pointer"
                aria-label={`Aumentar quantidade de ${product.name}`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onQuickAdd(product)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F2F0EB] hover:bg-[#FF5A00] text-[#141413] hover:text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
