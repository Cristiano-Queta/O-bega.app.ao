import { normalizeText } from '../game/state';
import { GameItem } from '../game/types';

interface ItemVisualProps {
  item: Pick<GameItem, 'name' | 'category' | 'keywords' | 'color' | 'shopId'>;
  size?: 'sm' | 'md' | 'lg';
}

type VisualKind =
  | 'burger'
  | 'chicken'
  | 'pizza'
  | 'groceries'
  | 'juice'
  | 'rice'
  | 'coffee'
  | 'medicine'
  | 'sunscreen'
  | 'headphones'
  | 'flowers'
  | 'clothes'
  | 'phone'
  | 'parcel';

function detectVisualKind(item: ItemVisualProps['item']): VisualKind {
  const text = normalizeText(`${item.name} ${item.category} ${(item.keywords ?? []).join(' ')}`);

  if (/hamburgu|amburgu|burger|smash|cheeseburger|sandes|sanduiche/.test(text)) return 'burger';
  if (/frango|piripiri|grelhad|churrasco|bife|carne|galinha|banana/.test(text)) return 'chicken';
  if (/pizza|calzone|massa/.test(text)) return 'pizza';
  if (/sumo|manga|maracuja|refrigerante|agua|bebida|cerveja|leite|garrafa/.test(text)) return 'juice';
  if (/cafe|espresso|cha|cappuccino|cacau/.test(text)) return 'coffee';
  if (/arroz|farinha|feijao|saco|grosso|grao|milho|acucar|oleo/.test(text)) return 'rice';
  if (/cesto|fresco|fruta|legume|verdura|abacate|tomate|laranja|pao|ovos|supermercado/.test(text)) return 'groceries';
  if (/medicament|remedio|vitamina|comprimid|capsul|xarope|farmacia|saude|paracetamol|aspirin/.test(text)) return 'medicine';
  if (/protetor|solar|creme|dermat|shampoo|sabonete|perfume|hidratant|cosmet/.test(text)) return 'sunscreen';
  if (/flor|ramo|rosa|eucalipto|presente|buque|planta/.test(text)) return 'flowers';
  if (/auscultador|fone|headphone|som|bluetooth|coluna|audio|power bank|carregador/.test(text)) return 'headphones';
  if (/telefone|telemovel|iphone|celular|smartphone|pc|computador|tablet|tv|eletronic/.test(text)) return 'phone';
  if (/roupa|camisa|camisola|calca|vestido|sapato|tenis|moda|bone|chapeu/.test(text)) return 'clothes';

  if (item.shopId === 'burger') return 'burger';
  if (item.shopId === 'begamart') return 'groceries';
  if (item.shopId === 'farmacia') return 'medicine';
  if (item.shopId === 'tech') return 'headphones';
  return 'parcel';
}

const SIZE_CLS: Record<NonNullable<ItemVisualProps['size']>, string> = {
  sm: 'w-10 h-10 rounded-xl',
  md: 'w-14 h-14 rounded-2xl',
  lg: 'w-20 h-20 rounded-2xl',
};

const BG_MAP: Record<VisualKind, string> = {
  burger: '#FEF3C7',
  chicken: '#FFEDD5',
  pizza: '#FEE2E2',
  groceries: '#ECFCCB',
  juice: '#FEF9C3',
  rice: '#F5EFE6',
  coffee: '#EFEBE9',
  medicine: '#DCFCE7',
  sunscreen: '#E0F2FE',
  headphones: '#DBEAFE',
  flowers: '#FCE7F3',
  clothes: '#EDE9FE',
  phone: '#E2E8F0',
  parcel: '#F3F4F6',
};

export default function ItemVisual({ item, size = 'md' }: ItemVisualProps) {
  const kind = detectVisualKind(item);
  const bg = BG_MAP[kind];

  return (
    <div
      className={`${SIZE_CLS[size]} shrink-0 flex items-center justify-center border border-black/[0.06] overflow-hidden`}
      style={{ backgroundColor: bg }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="w-[84%] h-[84%]" fill="none">
        {kind === 'burger' && (
          <g>
            {/* Bottom bun */}
            <rect x="11" y="43" width="42" height="9" rx="4.5" fill="#D97706" />
            <rect x="13" y="43" width="38" height="3" rx="1.5" fill="#F59E0B" />
            {/* Patty */}
            <rect x="9" y="34" width="46" height="9" rx="4" fill="#5C2C16" />
            {/* Melted cheddar */}
            <path d="M10 34H54V37L46 40L39 36L28 40L21 36L10 38V34Z" fill="#FACC15" />
            {/* Tomato */}
            <rect x="12" y="29" width="40" height="5" rx="2.5" fill="#DC2626" />
            {/* Lettuce */}
            <path d="M9 28C13 24 17 31 22 27C27 23 31 30 36 26C41 22 46 30 55 27V30H9V28Z" fill="#16A34A" />
            {/* Top sesame bun */}
            <path d="M11 26C11 15 20 10 32 10C44 10 53 15 53 26H11Z" fill="#EA9B2E" />
            <ellipse cx="24" cy="17" rx="2" ry="1.2" fill="#FEF3C7" transform="rotate(-15 24 17)" />
            <ellipse cx="33" cy="14.5" rx="2" ry="1.2" fill="#FEF3C7" />
            <ellipse cx="41" cy="18" rx="2" ry="1.2" fill="#FEF3C7" transform="rotate(15 41 18)" />
            <ellipse cx="29" cy="21" rx="1.8" ry="1.1" fill="#FEF3C7" />
            <ellipse cx="45" cy="22.5" rx="1.6" ry="1" fill="#FEF3C7" />
          </g>
        )}

        {kind === 'chicken' && (
          <g>
            {/* Plate */}
            <ellipse cx="32" cy="48" rx="24" ry="8" fill="#E5E7EB" />
            <ellipse cx="32" cy="47" rx="19" ry="5.5" fill="#FFFFFF" />
            {/* Drumstick bone */}
            <rect x="40" y="34" width="13" height="6" rx="3" fill="#F8FAFC" transform="rotate(-22 40 34)" />
            <circle cx="52" cy="29" r="3.5" fill="#F8FAFC" />
            <circle cx="54" cy="34" r="3.5" fill="#F8FAFC" />
            {/* Roasted chicken meat */}
            <ellipse cx="30" cy="35" rx="16" ry="11" fill="#C2410C" transform="rotate(-14 30 35)" />
            <ellipse cx="28" cy="32" rx="11" ry="6" fill="#EA580C" transform="rotate(-14 28 32)" />
            {/* Fried plantain / chili accent */}
            <rect x="16" y="42" width="13" height="5" rx="2.5" fill="#F59E0B" transform="rotate(10 16 42)" />
            <rect x="33" y="43" width="11" height="5" rx="2.5" fill="#FACC15" transform="rotate(-8 33 43)" />
          </g>
        )}

        {kind === 'pizza' && (
          <g>
            {/* Crust */}
            <path d="M12 16C24 9 40 9 52 16L49 23C39 17 25 17 15 23L12 16Z" fill="#D97706" />
            {/* Cheese triangle */}
            <path d="M15 22C25 16 39 16 49 22L32 54L15 22Z" fill="#FACC15" />
            {/* Sauce edge */}
            <path d="M17 23C26 18 38 18 47 23L32 50L17 23Z" fill="#FDE047" />
            {/* Pepperoni */}
            <circle cx="27" cy="27" r="4" fill="#DC2626" />
            <circle cx="38" cy="28" r="3.6" fill="#DC2626" />
            <circle cx="32" cy="38" r="4" fill="#DC2626" />
            {/* Basil */}
            <ellipse cx="25" cy="36" rx="3" ry="1.8" fill="#16A34A" transform="rotate(-25 25 36)" />
            <ellipse cx="38" cy="37" rx="2.5" ry="1.5" fill="#16A34A" transform="rotate(30 38 37)" />
          </g>
        )}

        {kind === 'groceries' && (
          <g>
            {/* Baguette */}
            <rect x="33" y="10" width="9" height="28" rx="4.5" fill="#D97706" transform="rotate(20 33 10)" />
            {/* Milk carton */}
            <rect x="17" y="17" width="14" height="20" rx="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <path d="M17 17L24 11L31 17H17Z" fill="#3B82F6" />
            <rect x="19" y="24" width="10" height="6" rx="1" fill="#60A5FA" />
            {/* Fruits */}
            <circle cx="24" cy="33" r="6.5" fill="#DC2626" />
            <circle cx="39" cy="33" r="7" fill="#F97316" />
            <path d="M39 26C41 22 45 22 46 24C44 26 41 27 39 26Z" fill="#16A34A" />
            {/* Crate */}
            <rect x="10" y="34" width="44" height="20" rx="3" fill="#B45309" />
            <rect x="10" y="40" width="44" height="2.5" fill="#92400E" />
            <rect x="10" y="47" width="44" height="2.5" fill="#92400E" />
          </g>
        )}

        {kind === 'juice' && (
          <g>
            {/* Straw */}
            <path d="M35 8L33 20" stroke="#EF4444" strokeWidth="3.5" strokeLinecap="round" />
            {/* Bottle cap / lid */}
            <rect x="21" y="14" width="22" height="5" rx="2.5" fill="#FF5A00" />
            {/* Body */}
            <path d="M19 19H45L42 52C41.8 54 40 55 38 55H26C24 55 22.2 54 22 52L19 19Z" fill="#FACC15" />
            <path d="M21 28H43L41 51C40.9 52.5 39.5 53 38 53H26C24.5 53 23.1 52.5 23 51L21 28Z" fill="#F59E0B" />
            {/* Mango slice label */}
            <circle cx="32" cy="38" r="8" fill="#FFFBEB" />
            <circle cx="32" cy="38" r="5" fill="#EA580C" />
            {/* Shine */}
            <rect x="24" y="22" width="3" height="24" rx="1.5" fill="#FFFFFF" opacity="0.45" />
          </g>
        )}

        {kind === 'rice' && (
          <g>
            {/* Burlap sack */}
            <path d="M22 14H42L40 20H24L22 14Z" fill="#A16207" />
            <path d="M19 20C14 27 12 37 14 48C14.8 52 18 54 22 54H42C46 54 49.2 52 50 48C52 37 50 27 45 20H19Z" fill="#D6A86C" />
            {/* Tie */}
            <rect x="22" y="19" width="20" height="3.5" rx="1.75" fill="#78350F" />
            {/* White label band */}
            <rect x="18" y="30" width="28" height="15" rx="3" fill="#FFFBEB" />
            <circle cx="28" cy="37.5" r="2.2" fill="#E5E7EB" />
            <circle cx="32" cy="35" r="2.2" fill="#F3F4F6" />
            <circle cx="36" cy="37.5" r="2.2" fill="#E5E7EB" />
            <circle cx="32" cy="40" r="2.2" fill="#F3F4F6" />
          </g>
        )}

        {kind === 'coffee' && (
          <g>
            {/* Steam */}
            <path d="M24 17C22 13 26 11 24 8" stroke="#A8A29E" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M32 16C30 12 34 10 32 7" stroke="#A8A29E" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M40 17C38 13 42 11 40 8" stroke="#A8A29E" strokeWidth="2.5" strokeLinecap="round" />
            {/* Handle */}
            <path d="M43 26H47C51 26 53 29 53 33C53 37 50 40 46 40H42" stroke="#78350F" strokeWidth="4" strokeLinecap="round" />
            {/* Cup */}
            <path d="M16 23H44V37C44 43.6 38.6 49 32 49H28C21.4 49 16 43.6 16 37V23Z" fill="#78350F" />
            <ellipse cx="30" cy="23" rx="14" ry="3.5" fill="#451A03" />
            {/* Saucer */}
            <ellipse cx="30" cy="51" rx="20" ry="4" fill="#D6D3D1" />
          </g>
        )}

        {kind === 'medicine' && (
          <g>
            {/* Medicine box */}
            <rect x="8" y="18" width="28" height="34" rx="4" fill="#FFFFFF" stroke="#86EFAC" strokeWidth="2" />
            {/* Green cross */}
            <rect x="19" y="26" width="6" height="16" rx="1.5" fill="#16A34A" />
            <rect x="14" y="31" width="16" height="6" rx="1.5" fill="#16A34A" />
            {/* Pill bottle */}
            <rect x="38" y="24" width="18" height="28" rx="4" fill="#EA580C" />
            <rect x="36" y="19" width="22" height="6" rx="2" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="40" y="32" width="14" height="11" rx="2" fill="#FFFBEB" />
            {/* Capsule pill */}
            <rect x="20" y="45" width="14" height="7" rx="3.5" fill="#DC2626" transform="rotate(-18 20 45)" />
            <rect x="27" y="43" width="7" height="7" rx="3.5" fill="#FFFFFF" transform="rotate(-18 20 45)" />
          </g>
        )}

        {kind === 'sunscreen' && (
          <g>
            {/* Cap */}
            <rect x="24" y="10" width="16" height="7" rx="2" fill="#0284C7" />
            {/* Bottle */}
            <rect x="18" y="17" width="28" height="36" rx="8" fill="#FFFFFF" stroke="#7DD3FC" strokeWidth="2" />
            {/* Sun */}
            <circle cx="32" cy="31" r="7" fill="#FACC15" />
            {/* Wave */}
            <path d="M19 42C24 38 29 45 35 41C40 38 43 42 45 41V48C45 50 43 52 40 52H24C21 52 19 50 19 48V42Z" fill="#0EA5E9" />
          </g>
        )}

        {kind === 'headphones' && (
          <g>
            {/* Headband */}
            <path d="M15 35V30C15 19.5 22.6 12 32 12C41.4 12 49 19.5 49 30V35" stroke="#1D4ED8" strokeWidth="5.5" strokeLinecap="round" />
            {/* Earcups */}
            <rect x="10" y="30" width="11" height="19" rx="5" fill="#1E293B" />
            <rect x="43" y="30" width="11" height="19" rx="5" fill="#1E293B" />
            <rect x="13" y="34" width="3" height="11" rx="1.5" fill="#3B82F6" />
            <rect x="48" y="34" width="3" height="11" rx="1.5" fill="#3B82F6" />
            {/* Sound dot */}
            <circle cx="32" cy="48" r="5" fill="#F59E0B" />
            <circle cx="32" cy="48" r="2" fill="#FFFFFF" />
          </g>
        )}

        {kind === 'flowers' && (
          <g>
            {/* Kraft wrap */}
            <path d="M18 32H46L37 55H27L18 32Z" fill="#D6A86C" />
            <path d="M24 38H40" stroke="#92400E" strokeWidth="2.5" strokeLinecap="round" />
            {/* Leaves */}
            <ellipse cx="19" cy="28" rx="6" ry="3.5" fill="#16A34A" transform="rotate(-35 19 28)" />
            <ellipse cx="45" cy="28" rx="6" ry="3.5" fill="#15803D" transform="rotate(35 45 28)" />
            {/* Blooms */}
            <circle cx="24" cy="22" r="7" fill="#EC4899" />
            <circle cx="40" cy="22" r="7" fill="#FF5A00" />
            <circle cx="32" cy="17" r="7.5" fill="#F43F5E" />
            <circle cx="32" cy="17" r="2.8" fill="#FDE047" />
            <circle cx="24" cy="22" r="2.3" fill="#FEF08A" />
            <circle cx="40" cy="22" r="2.3" fill="#FEF08A" />
          </g>
        )}

        {kind === 'clothes' && (
          <g>
            <path
              d="M22 14L12 22L18 30L22 27V50H42V27L46 30L52 22L42 14H36C36 17 34 19 32 19C30 19 28 17 28 14H22Z"
              fill={item.color || '#6366F1'}
            />
            <path d="M28 14C28 17 30 19 32 19C34 19 36 17 36 14" stroke="#FFFFFF" strokeWidth="2" />
          </g>
        )}

        {kind === 'phone' && (
          <g>
            <rect x="20" y="9" width="24" height="46" rx="5" fill="#1E293B" />
            <rect x="23" y="14" width="18" height="34" rx="2" fill="#38BDF8" />
            <circle cx="32" cy="51.5" r="2" fill="#94A3B8" />
            <rect x="26" y="20" width="12" height="6" rx="1.5" fill="#FFFFFF" opacity="0.85" />
            <rect x="26" y="30" width="12" height="12" rx="2" fill="#FF5A00" />
          </g>
        )}

        {kind === 'parcel' && (
          <g>
            <path d="M32 10L52 20V44L32 54L12 44V20L32 10Z" fill={item.color || '#D97706'} />
            <path d="M32 10L52 20L32 30L12 20L32 10Z" fill="#FFFFFF" opacity="0.28" />
            <path d="M32 30V54L52 44V20L32 30Z" fill="#000000" opacity="0.14" />
            <path d="M22 15L42 25V34" stroke="#FEF3C7" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        )}
      </svg>
    </div>
  );
}
