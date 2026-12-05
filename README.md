# Douglas Oakports — Ótica & Oficina Especializada (Ribeirão Preto – SP)

Plataforma completa de e-commerce, catálogo técnico e gestão de oficina para a **Douglas Oakports**, loja especializada em óculos **Oakley, Ray-Ban, Prada e Carrera**, lentes de reposição originais e manutenção profissional em **Ribeirão Preto – SP**.

---

## Principais Funcionalidades

### Loja & Experiência do Cliente
- **Catálogo Dinâmico (`/loja`)**: filtros por categoria (`Óculos`, `Lentes`, `Acessórios`), marca (`Oakley`, `Ray-Ban`, `Prada`, `Carrera`), busca por nome/SKU/código de referência (ex: `OO9102`) e ordenação.
- **Página de Produto (`/produto/$slug`)**: fotos em estúdio escuro, variantes de cor, indicador de estoque em tempo real, destaque **5% OFF no PIX**, parcelamento em até **12x sem juros**, calculadora de frete via CEP e avaliações reais com formulário para novos comentários.
- **Identificador de Modelo (`/identificar-modelo`)**: buscador inteligente por código gravado na haste (`OOxxxx` / `RBxxxx`) que exibe material, tamanhos e lista automaticamente lentes e kits de borrachas compatíveis no estoque + guias visuais de haste.
- **Oficina & Ordem de Serviço Online (`/manutencao`)**: construtor interativo de orçamento com faixa de preço e prazo estimado em tempo real; gera protocolo rastreável **`OS-2026-XXXX`** e integração direta com WhatsApp.
- **Checkout Completo (`/carrinho`)**: carrinho persistente com slide-over drawer, validação de cupons no servidor (`DOUGLAS10`, `OAKLEY15`, `RIBEIRAO50`), cálculo de frete via ViaCEP com **Retirada Grátis no Centro de Ribeirão Preto**, **Motoboy Expresso RP** (grátis acima de R$ 400) e **Correios PAC/SEDEX**, pagamento PIX (com desconto automático de 5% e código Copia e Cola) e baixa automática de estoque em transação SQLite.
- **Rastreamento Público (`/rastrear`)**: consulta de pedidos (`PED-2026-XXXX`) e Ordens de Serviço da oficina (`OS-2026-XXXX`) com linha do tempo visual.
- **Conta do Cliente (`/conta`)**: cadastro, login seguro com cookies HTTP-only, edição de endereço/CEP padrão e histórico de pedidos e manutenções.

### Sistema por Trás (Backend & Painel Admin)
- **Persistência SQLite Nativa (`node:sqlite`)**: banco relacional em `data/douglas-oakports.db` (com criação e seed automático na primeira execução), cobrindo `products`, `users`, `sessions`, `coupons`, `orders`, `repair_orders`, `reviews`, `leads` e `contact_messages`.
- **Painel Administrativo (`/admin`)**:
  - **Dashboard**: KPIs em tempo real, gráficos Recharts de pedidos por status e estoque por categoria, e alerta de estoque baixo (`≤ 3` unidades).
  - **Produtos**: CRUD completo + ajuste rápido de estoque inline.
  - **Pedidos**: atualização de status e código de rastreio.
  - **Oficina (OS)**: atualização de etapa na bancada, valor fechado de orçamento e notas técnicas visíveis no rastreamento.
  - **Cupons**: criação e ativação/desativação de códigos promocionais.
  - **Leads & Contatos**: visualização de inscritos da newsletter/modal e tickets de atendimento.
- **Pronto para PostgreSQL / Supabase**: inclui migração SQL completa em `supabase/migrations/20261205000000_full_store_and_workshop_schema.sql`.

---

## Como Rodar Localmente

**Pré-requisitos:** Node.js 22.12+ (para suporte nativo a `node:sqlite`).

```sh
# 1. Instalar dependências
npm install

# 2. Subir em modo desenvolvimento
npm run dev
```

Acesse o endereço exibido no terminal (por padrão `http://localhost:3000`).

### Build de Produção (Node.js)

```sh
npm run build
npm run typecheck
npm start
```

> Para publicar na Cloudflare ou Vercel, defina `NITRO_PRESET=cloudflare` (ou outro preset suportado pelo Nitro) antes de executar `npm run build`.

---

## Credenciais de Demonstração

- **Painel Admin (`/admin`):**
  - E-mail: `admin@douglasoakports.com.br`
  - Senha: `Douglas@2026`
- **Conta Cliente (`/conta`):**
  - E-mail: `cliente@exemplo.com`
  - Senha: `Cliente@123`
- **Cupons pré-cadastrados:** `DOUGLAS10` (10% OFF), `OAKLEY15` (15% OFF acima de R$ 1.500), `RIBEIRAO50` (R$ 50 OFF acima de R$ 350).

---

## Localização & Atendimento

- **Endereço:** Rua Álvares Cabral, 642 — Centro, Ribeirão Preto – SP, CEP 14010-080
- **WhatsApp:** +55 16 99386-2154
- **Instagram:** [@douglasoakports](https://www.instagram.com/douglasoakports)
