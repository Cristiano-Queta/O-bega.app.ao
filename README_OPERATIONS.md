# O BEGA — Delivery Operations

Aplicação web de operações de delivery, construída sobre o repositório existente O-bega.app.ao. Esta edição substitui a experiência de mundo 3D por uma interface operacional 2D, mantendo React, TypeScript, Vite e a configuração Firebase já existente.

## Módulos incluídos na interface

- Visão geral adaptada a cliente, entregador, comerciante, administrador e afiliado.
- Assistente BEGA AI (fluxos demonstrativos locais; não consulta plataformas externas).
- Encomendas e estados operacionais.
- Entregas e missões.
- Mapa 2D OpenStreetMap centrado em Luanda.
- Lojas, catálogo e carrinho demonstrativo.
- Central de comunicação (atalhos; contactos reais ainda não ligados).
- Carteira de demonstração e movimentos.
- Relatórios e exportação CSV.
- Parceiros, referências e comissões demonstrativas.
- Ajuda, incidentes, conta e definições.

## Executar

\`\`\`bash
npm install
npm run dev
\`\`\`

O projeto conserva o comando de build existente: \`npm run build\`.

## Limites importantes desta entrega

Esta é uma base funcional de interface e protótipo navegável. Os registos operacionais de demonstração são guardados no armazenamento local do navegador. A autenticação Google usa a configuração Firebase existente, mas os módulos novos ainda não gravam dados operacionais no Firestore.

Não estão ativos:
- Integrações com MANO, Kubinga, Tupuca, Tukoo ou outros serviços.
- Pagamentos, depósitos, levantamentos ou custódia de dinheiro.
- GPS real de entregadores, atribuição real de missões ou despacho automático.
- Chamadas VoIP, gravação ou envio real de mensagens.
- Liquidação de comissões e pagamentos de afiliados.
- Tickets persistentes de suporte ou relatórios de dados reais.

Os valores, lojas, encomendas, contactos e indicadores apresentados são exemplos de demonstração. Não devem ser usados para transações reais.

## Próximas etapas de produção

1. Definir modelos de dados e regras Firestore para perfis, lojas, produtos, encomendas, eventos, tickets e parceiros.
2. Implementar operações críticas exclusivamente no servidor, com validação de identidade e autorização por função.
3. Criar livro financeiro de dupla entrada ou ledger imutável, idempotência e reconciliação com prestador de pagamentos autorizado.
4. Ligar mapas e localização com consentimento, retenção mínima e permissões por encomenda.
5. Implementar conectores oficiais e webhooks apenas com autorização dos fornecedores.
6. Adicionar testes automatizados, CI e revisão de segurança antes de produção.

Nunca guardar chaves privadas, credenciais de pagamento ou segredos de servidor no frontend.
