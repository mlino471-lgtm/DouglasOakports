# Douglas Xports — Ótica & Oficina Especializada (Ribeirão Preto – SP)

Plataforma completa de e-commerce, catálogo técnico, logística integrada Correios, automação de e-mails/marketing e gestão de oficina para a **Douglas Xports**, loja especializada em óculos **Oakley, Ray-Ban, Prada e Carrera**, lentes de reposição originais e manutenção profissional em **Ribeirão Preto – SP**.

Site oficial: `https://douglasxports.com.br`

---

## Principais Funcionalidades

### Loja, Tema & Experiência do Cliente
- **Seletor de Tema no Topo (`☀ Branco` / `🌙 Escuro`)**: alternância instantânea entre fundo branco claro e fundo escuro carbono, persistida automaticamente no navegador.
- **Catálogo Dinâmico (`/loja`)**: filtros por categoria (`Óculos`, `Lentes`, `Acessórios`), marca (`Oakley`, `Ray-Ban`, `Prada`, `Carrera`), busca por nome/SKU/código de referência (ex: `OO9102`) e ordenação.
- **Página de Produto (`/produto/$slug`)**: fotos em estúdio, variantes de cor, indicador de estoque, **5% OFF no PIX**, **12x sem juros**, calculadora Correios com data exata de chegada e avaliações verificadas.
- **Identificador de Modelo (`/identificar-modelo`)**: buscador inteligente por código gravado na haste (`OOxxxx` / `RBxxxx`) que exibe material, tamanhos e peças compatíveis em estoque + guias visuais de haste.
- **Oficina & Ordem de Serviço Online (`/manutencao`)**: construtor interativo de orçamento com faixa de preço e prazo estimado; gera protocolo rastreável **`OS-2026-XXXX`** e integração com WhatsApp.
- **Checkout 100% Completo (`/carrinho`)**:
  - Auto-preenchimento de endereço via **ViaCEP / BrasilAPI**
  - Cálculo exato de frete **Correios PAC (03298)** e **SEDEX (03220)** por peso real, peso cúbico e dimensões da embalagem + **data exata de chegada** considerando dias úteis e feriados nacionais
  - Opções locais em Ribeirão Preto: **Retirada Grátis na Oficina** e **Motoboy Expresso RP** (grátis acima de R$ 400)
  - Validação de cupons (`DOUGLAS10`, `OAKLEY15`, `RIBEIRAO50`)
  - Pagamento completo via **Checkout Integrado InfinitePay**: geração de link oficial hospedado para **PIX (5% OFF)** e **Cartão de Crédito até 12x**, verificação automática (`payment_check`), webhook em `/api/webhooks/infinitepay` e opção **WhatsApp**
  - Criação automática de conta opcional e visualização imediata do **e-mail automático de compra confirmada**
- **Portal do Cliente (`/conta`)**:
  - Cadastro completo (CPF, CEP, endereço, opt-in promocional) com envio automático de **E-mail de Boas-Vindas**
  - Meus Pedidos com barra de progresso, **previsão exata de entrega**, código **Correios** e linha do tempo completa de movimentação
  - Rastreamento rápido integrado, Minhas Manutenções (OS), Carrinho salvo e **Meus E-mails** (visualização de todos os e-mails automáticos recebidos)
- **Rastreamento Público (`/rastrear`)**: consulta de pedidos (`PED-...`), códigos Correios (`BR...SP`) e OS (`OS-...`) com cronologia detalhada.

### Sistema por Trás (Back-end, Correios, E-mail & Marketing Automático)
- **Motor Exato de Frete Correios (`src/server/correios.server.ts`)**: calcula peso real + cúbico, consulta ViaCEP/BrasilAPI, suporta tokens ao vivo da **API Oficial Correios CWS** ou **Melhor Envio**, e possui matriz tarifária nacional exata PAC/SEDEX a partir do CEP de origem `14010-170` (Ribeirão Preto – SP).
- **Automação de E-mails & Marketing (`src/server/email.server.ts` + `src/server/automation.server.ts`)**:
  - Usa `nodemailer` quando configurado via SMTP (env ou painel `/admin`), com fallback garantido na **Caixa de Saída Local** (`email_logs`) para inspeção em tempo real
  - **Compra Confirmada / Obrigado por Comprar**: disparado automaticamente no checkout e na confirmação de pagamento, informando itens, valores e a **data exata de chegada**
  - **Pedido Postado / Rastreio Correios**: disparado automaticamente ao postar o pedido no painel Admin
  - **Itens no Carrinho (Carrinho Abandonado)**: sincroniza o carrinho no banco (`abandoned_carts`) e envia lembretes automáticos via worker em segundo plano (ou disparo manual no `/admin`)
  - **Promoções para Todos os Clientes**: disparo automático ao criar cupons/ofertas ou campanhas manuais para toda a base opt-in
- **Painel Administrativo (`/admin`)**:
  - Layout intuitivo com **menu lateral fixo**, **Atalhos Rápidos** no Dashboard e acesso direto à loja
  - **Produtos (Gestão Completa)**: criar, editar todos os campos (preço, preço promocional com cálculo de `% OFF`, SKU, marca, categoria, descrição, badge, peso, dimensões, destaques e variantes de cor com seletor hexadecimal), duplicar, excluir, ativar/pausar, ajustar estoque com `−/+` inline e **enviar foto do computador ou escolher da galeria**
  - **Editor Visual da Página Inicial (CMS Completo)**: edição ao vivo de todas as seções da home (`Hero`, `Barra de Promoções`, `Selos de Confiança`, `Antes & Depois`, `Categorias`, `Banners`, `Reparos Recentes`, `Avaliações`, `Perguntas Frequentes`) + dados da loja (`WhatsApp`, endereço, horários, redes sociais, texto do rodapé) com botão de restauração padrão
  - **Cupons**: criar, editar, ativar/desativar, excluir cupons (percentual ou valor fixo, pedido mínimo, limite de usos) com prévia de desconto e opção de disparo de e-mail promocional
  - **Pedidos** (com botão *Postar Correios*), **Oficina (OS)**, **E-mails & Marketing**, **Correios & SMTP** e **Leads & Contatos**.

---

## Como Rodar Localmente

**Pré-requisitos:** Node.js 22.12+ (para suporte nativo a `node:sqlite`).

```sh
npm install
npm run dev
```

Acesse `http://localhost:3000`.

### Build de Produção (Node.js)

```sh
npm run build
npm run typecheck
npm start
```

### Variáveis de Ambiente Opcionais (`.env`)
- `INFINITEPAY_HANDLE=` *(sua InfiniteTag sem `$`, também configurável direto no painel `/admin`)*
- `INFINITEPAY_API_KEY=` *(chave opcional `inchk_...`, também configurável no `/admin`)*
- `VITE_SITE_URL=` *(URL pública da loja para retorno e webhook `/api/webhooks/infinitepay`)*
- `CORREIOS_ORIGIN_CEP=14010170`
- `CORREIOS_API_TOKEN=` *(token CWS opcional; sem ele o sistema usa a tabela nacional exata)*
- `MELHOR_ENVIO_TOKEN=` *(opcional)*
- `SMTP_HOST=`, `SMTP_PORT=587`, `SMTP_USER=`, `SMTP_PASS=`, `SMTP_FROM=` *(opcional — também configurável direto no painel `/admin`)*

---

## Credenciais de Demonstração

- **Painel Admin (`/admin`):** `admin@douglasxports.com.br` / `Douglas@2026`
- **Conta Cliente (`/conta`):** `cliente@exemplo.com` / `Cliente@123`
- **Cupons pré-cadastrados:** `DOUGLAS10` (10% OFF), `OAKLEY15` (15% OFF acima de R$ 1.500), `RIBEIRAO50` (R$ 50 OFF acima de R$ 350)
- **Localização:** Rua Garibaldi, 190, Sala 2 — Centro, Ribeirão Preto – SP (`14010-170`) · **CNPJ:** `66.488.387/0001-85` · WhatsApp `+55 16 99386-2154`
