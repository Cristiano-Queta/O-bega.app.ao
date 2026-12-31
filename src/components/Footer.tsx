import { AppRoute } from '../types';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
  onSelectNeighborhood: (id: string) => void;
}

export default function Footer({ onNavigate, onSelectNeighborhood }: FooterProps) {
  return (
    <footer className="mt-20 border-t border-black/[0.08] bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-3">
          <p className="font-display text-2xl font-extrabold tracking-tight text-[#141413]">
            O Bega
          </p>
          <p className="text-sm text-[#57534E] leading-relaxed max-w-xs">
            Supermercado BegaMart, restaurantes locais, farmácia e compras por grosso entregues em minutos em Luanda.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold text-[#141413] mb-3">Explorar</h3>
          <ul className="space-y-2 text-sm text-[#57534E]">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('begamart')}
                className="hover:text-[#141413] transition-colors cursor-pointer"
              >
                BegaMart (Supermercado)
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('restaurantes')}
                className="hover:text-[#141413] transition-colors cursor-pointer"
              >
                Restaurantes em Luanda
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('farmacia')}
                className="hover:text-[#141413] transition-colors cursor-pointer"
              >
                Farmácia e Saúde
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('pedidos')}
                className="hover:text-[#141413] transition-colors cursor-pointer"
              >
                Acompanhar Pedidos
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold text-[#141413] mb-3">Zonas de entrega</h3>
          <ul className="space-y-2 text-sm text-[#57534E]">
            {[
              { id: 'talatona', label: 'Talatona' },
              { id: 'mutamba', label: 'Centro / Mutamba' },
              { id: 'miramar', label: 'Miramar' },
              { id: 'nova-vida', label: 'Nova Vida e Benfica' },
            ].map((zone) => (
              <li key={zone.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectNeighborhood(zone.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-[#141413] transition-colors cursor-pointer"
                >
                  {zone.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold text-[#141413] mb-3">Apoio ao cliente</h3>
          <ul className="space-y-2 text-sm text-[#57534E]">
            <li>suporte@obega.ao</li>
            <li className="tabular-nums">+244 923 000 000</li>
            <li>Todos os dias · 07h00 – 23h30</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-black/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#78716C]">
          <span>© 2026 O Bega · Luanda, Angola</span>
          <span>Pagamentos via Multicaixa Express, TPA na entrega e Carteira Bega</span>
        </div>
      </div>
    </footer>
  );
}
