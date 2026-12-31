# O BEGA — Delivery Operations

Aplicação 2D de delivery para clientes, comerciantes, entregadores e administração. A experiência principal já não depende do mundo voxel/3D.

## Stack
- React 19 + TypeScript + Vite
- Firebase Authentication (Google)
- Cloud Firestore (catálogo, encomendas, mensagens, candidaturas, suporte e pedidos de carteira)
- OpenStreetMap incorporado para mapa base
- Lucide React

## Módulos
- **Cliente:** explorar lojas e produtos, carrinho, checkout, encomendas e acompanhamento de estados.
- **Comerciante:** candidatura de loja, publicação de produtos, stock e processamento de encomendas.
- **Entregador:** candidatura/aprovação, disponibilidade, lista de missões prontas, aceitação de missão, confirmação de recolha, início de rota e entrega.
- **Comunicação:** mensagens associadas a cada encomenda.
- **Mapa:** mapa geográfico de Luanda e partilha voluntária da localização GPS do entregador durante a operação.
- **Carteira:** pedidos de carregamento e levantamento para análise, sem movimentação de fundos.
- **Relatórios:** contagem e distribuição de estados das encomendas visíveis ao utilizador.
- **Parceiros:** candidaturas para entregadores, lojas e afiliados.
- **Suporte:** abertura de ocorrências.
- **Administração:** aprovação/rejeição de candidaturas.

## Executar
```bash
bun install
bun run dev
```

Verificação:
```bash
bun run lint
bun run build
```

## Firestore
As coleções novas estão protegidas por regras específicas em firestore.rules:
- deliveryProfiles
- deliveryStores
- deliveryProducts
- deliveryOrders e subcoleção messages
- deliveryRiderPresence
- deliveryLocations
- deliveryStoreApplications
- deliveryRiderApplications
- deliveryAffiliateApplications
- deliveryWalletRequests
- deliverySupportTickets

Os índices compostos usados nas consultas estão em firestore.indexes.json.

**Antes de testar dados reais**, publicar as regras e os índices no projeto Firebase correto e validar as permissões com contas de cada perfil. Não substituir as regras antigas sem rever a compatibilidade com as coleções do jogo anterior.

## Limites que ainda não são produção
- A criação de encomenda e os preços/totais enviados pelo browser ainda precisam de validação autoritativa numa Cloud Function/servidor. Regras Firestore não substituem uma verificação de stock/preço transacional.
- A aceitação de missão precisa de operação atómica/transaction para evitar dois entregadores a aceitar simultaneamente o mesmo pedido.
- A partilha GPS grava coordenadas, mas a interface ainda não apresenta o marcador ao cliente nem calcula rota/ETA real.
- Não existe pagamento online, carteira com saldo real, liquidação de comissões ou integração bancária.
- Não existem chamadas VoIP, push notifications nem conectores oficiais MANO, Kubinga, Tupuca ou Tukoo.
- O checkout usa dinheiro na entrega ou TPA na entrega, quando disponível, acordado diretamente entre cliente e loja.

Esta entrega é uma base funcional ligada ao Firebase para desenvolver e testar o fluxo operacional. Não deve ser usada para movimentar dinheiro real ou operar entregas comerciais sem concluir a camada de backend, testes de segurança e integrações.
