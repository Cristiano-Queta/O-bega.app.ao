export type AppRoute = 'inicio' | 'begamart' | 'restaurantes' | 'farmacia' | 'pedidos';

export type CategoryId =
  | 'todos'
  | 'begamart'
  | 'restaurantes'
  | 'farmacia'
  | 'bebidas'
  | 'eletronica'
  | 'flores'
  | 'grosso';

export type PaymentMethod = 'multicaixa' | 'entrega' | 'carteira';

export type OrderStage = 0 | 1 | 2 | 3;

export interface Neighborhood {
  id: string;
  name: string;
  zone: string;
  etaMinutes: number;
  deliveryFee: number;
}

export interface ProductVariant {
  label: string;
  priceDelta: number;
}

export type ArtMotif =
  | 'apple'
  | 'milk'
  | 'bread'
  | 'coffee'
  | 'water'
  | 'burger'
  | 'pizza'
  | 'fish'
  | 'salad'
  | 'pill'
  | 'heart'
  | 'sun'
  | 'wine'
  | 'juice'
  | 'soda'
  | 'headphones'
  | 'battery'
  | 'flower'
  | 'box'
  | 'rice'
  | 'oil'
  | 'soap';

export interface Product {
  id: string;
  name: string;
  store: string;
  category: Exclude<CategoryId, 'todos'>;
  subCategory: string;
  price: number;
  unit: string;
  etaMinutes: number;
  image?: string;
  artMotif: ArtMotif;
  artTone: string;
  artInk: string;
  artLabel: string;
  description: string;
  highlights: string[];
  variants?: ProductVariant[];
  rating: number;
  popularity: number;
  tag?: string;
}

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  store: string;
  category: Exclude<CategoryId, 'todos'>;
  unitPrice: number;
  variantLabel?: string;
  quantity: number;
  image?: string;
  artMotif: ArtMotif;
  artTone: string;
  artInk: string;
}

export interface Order {
  id: string;
  createdAt: string;
  updatedAt: number;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  coinsDiscount: number;
  coinsEarned: number;
  total: number;
  neighborhood: string;
  address: string;
  customerName: string;
  phone: string;
  note?: string;
  paymentMethod: PaymentMethod;
  etaMinutes: number;
  riderName: string;
  riderVehicle: string;
  stage: OrderStage;
}

export interface RestaurantInfo {
  id: string;
  name: string;
  cuisine: string;
  neighborhood: string;
  etaMinutes: number;
  rating: number;
  minOrder: number;
  image?: string;
}
