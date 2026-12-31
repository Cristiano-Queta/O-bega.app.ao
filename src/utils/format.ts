export function formatKz(amount: number): string {
  const formatted = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formatted} Kz`;
}

export function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-AO', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const FREE_DELIVERY_THRESHOLD = 25000;
export const COINS_PER_1000_KZ = 4;
export const COINS_REDEEM_UNIT = 100;
export const COINS_REDEEM_VALUE = 1000;

export function getPaymentLabel(method: 'multicaixa' | 'entrega' | 'carteira'): string {
  switch (method) {
    case 'multicaixa':
      return 'Multicaixa Express';
    case 'entrega':
      return 'Pagamento na entrega';
    case 'carteira':
      return 'Carteira Bega';
  }
}

export const ORDER_STAGES = [
  {
    title: 'Pedido confirmado',
    description: 'Recebemos a sua encomenda e notificámos a loja.',
  },
  {
    title: 'Em preparação',
    description: 'A equipa está a separar e embalar os seus artigos.',
  },
  {
    title: 'Estafeta a caminho',
    description: 'O estafeta recolheu o pedido e segue para a sua morada.',
  },
  {
    title: 'Entregue',
    description: 'Encomenda concluída. Obrigado por escolher O Bega.',
  },
] as const;
