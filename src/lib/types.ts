export type Brand = "Oakley" | "Ray-Ban" | "Prada" | "Carrera";
export type ProductCategory = "Óculos" | "Lentes" | "Acessórios";

export type ProductColor = {
  name: string;
  hex: string;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  brand: Brand;
  category: ProductCategory;
  model?: string | null;
  sku: string;
  price: number;
  comparePrice?: number | null;
  stock: number;
  active: boolean;
  featured: boolean;
  description: string;
  features: string[];
  colors: ProductColor[];
  imageUrl: string;
  badge?: string | null;
  rating: number;
  reviewsCount: number;
  createdAt?: string;
  updatedAt?: string;
};

export type Review = {
  id: string;
  productId: string;
  authorName: string;
  city: string;
  rating: number;
  comment: string;
  verified: boolean;
  createdAt: string;
};

export type UserRole = "customer" | "admin";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  cpf: string | null;
  role: UserRole;
  defaultCep: string | null;
  defaultAddress: string | null;
  marketingOptIn: boolean;
};

export type DeliveryType =
  | "retirada_rp"
  | "motoboy_rp"
  | "correios_pac"
  | "correios_sedex";

export type ShippingOption = {
  id: DeliveryType;
  serviceCode?: string;
  label: string;
  subtitle: string;
  days: string;
  businessDays: number;
  estimatedDate: string;
  estimatedDateFormatted: string;
  price: number;
  region: string;
  localRp: boolean;
  provider: string;
  weightGrams: number;
  dimensions: string;
};

export type ShippingLookupResult = {
  cep: string;
  originCep: string;
  city: string;
  state: string;
  neighborhood?: string;
  street?: string;
  isRibeiraoPreto: boolean;
  weightGrams: number;
  cubicWeightGrams: number;
  billedWeightGrams: number;
  dimensions: string;
  options: ShippingOption[];
};

export type PaymentMethod =
  | "infinitepay_pix"
  | "infinitepay_cartao"
  | "pix"
  | "cartao_credito"
  | "boleto"
  | "whatsapp";
export type PaymentStatus = "aguardando" | "aprovado" | "recusado";

export type OrderStatus =
  | "pendente"
  | "confirmado"
  | "preparando"
  | "enviado"
  | "entregue"
  | "cancelado";

export type TrackingEvent = {
  date: string;
  location: string;
  status: string;
  detail: string;
};

export type OrderItem = {
  productId: string;
  slug: string;
  name: string;
  brand: string;
  category?: string;
  color: string;
  qty: number;
  unitPrice: number;
  imageUrl?: string;
};

export type Order = {
  id: string;
  code: string;
  userId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerCpf?: string | null;
  deliveryType: DeliveryType;
  cep: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  installments: number;
  couponCode: string | null;
  subtotal: number;
  discount: number;
  shippingCost: number;
  total: number;
  status: OrderStatus;
  trackingCode: string | null;
  estimatedDeliveryDate: string | null;
  estimatedDeliveryDays: number | null;
  packageWeightGrams: number;
  packageDimensions: string | null;
  shippingProvider: string | null;
  trackingEvents: TrackingEvent[];
  checkoutUrl?: string | null;
  infinitepaySlug?: string | null;
  infinitepayNsu?: string | null;
  infinitepayReceiptUrl?: string | null;
  notes: string | null;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
};

export type RepairStatus =
  | "recebido"
  | "em_analise"
  | "orcamento_enviado"
  | "aprovado"
  | "em_manutencao"
  | "pronto"
  | "entregue"
  | "cancelado";

export type RepairOrder = {
  id: string;
  code: string;
  userId: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  brand: string;
  modelRef: string;
  services: string[];
  description: string;
  deliveryMode: "balcao_rp" | "correios";
  estimatedMin: number;
  estimatedMax: number;
  quotedPrice: number | null;
  status: RepairStatus;
  technicianNotes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Coupon = {
  code: string;
  type: "percent" | "fixed";
  value: number;
  minOrder: number;
  maxUses: number | null;
  uses: number;
  active: boolean;
  description: string;
  expiresAt: string | null;
  createdAt?: string;
};

export type Lead = {
  id: string;
  email: string;
  source: "newsletter" | "exit_intent";
  couponCode: string | null;
  createdAt: string;
};

export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: "novo" | "respondido";
  createdAt: string;
};

export type EmailType =
  | "welcome"
  | "order_confirmed"
  | "order_shipped"
  | "abandoned_cart"
  | "promo_campaign"
  | "repair_created";

export type EmailStatus = "enviado_smtp" | "caixa_saida_local" | "erro";

export type EmailLog = {
  id: string;
  toEmail: string;
  toName: string | null;
  type: EmailType;
  subject: string;
  htmlBody: string;
  status: EmailStatus;
  providerInfo: string | null;
  relatedCode: string | null;
  createdAt: string;
};

export type AbandonedCartItem = {
  productId: string;
  name: string;
  brand: string;
  color: string;
  qty: number;
  price: number;
  imageUrl?: string;
};

export type AbandonedCart = {
  id: string;
  sessionKey: string;
  userId: string | null;
  email: string | null;
  customerName: string | null;
  items: AbandonedCartItem[];
  subtotal: number;
  recovered: boolean;
  reminderSentAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type MarketingCampaign = {
  id: string;
  title: string;
  subject: string;
  headline: string;
  bodyText: string;
  couponCode: string | null;
  recipientsCount: number;
  triggerType: "manual" | "auto_coupon" | "auto_promo";
  status: string;
  createdAt: string;
};

export type StoreSettings = {
  origin_cep: string;
  abandoned_cart_minutes: string;
  auto_email_enabled: string;
  auto_promo_on_coupon: string;
  correios_api_token: string;
  melhor_envio_token: string;
  infinitepay_handle: string;
  infinitepay_api_key: string;
  infinitepay_site_url: string;
  smtp_host: string;
  smtp_port: string;
  smtp_user: string;
  smtp_pass: string;
  smtp_from: string;
};

export type TrackingResult =
  | {
      kind: "order";
      code: string;
      status: OrderStatus;
      paymentMethod: PaymentMethod;
      paymentStatus: PaymentStatus;
      installments: number;
      customerFirstName: string;
      city: string | null;
      state: string | null;
      deliveryType: DeliveryType;
      total: number;
      shippingCost: number;
      trackingCode: string | null;
      estimatedDeliveryDate: string | null;
      estimatedDeliveryDays: number | null;
      packageWeightGrams: number;
      packageDimensions: string | null;
      shippingProvider: string | null;
      trackingEvents: TrackingEvent[];
      items: Array<{ name: string; color: string; qty: number; unitPrice: number }>;
      createdAt: string;
      updatedAt: string;
    }
  | {
      kind: "repair";
      code: string;
      status: RepairStatus;
      customerFirstName: string;
      brand: string;
      modelRef: string;
      services: string[];
      deliveryMode: "balcao_rp" | "correios";
      estimatedMin: number;
      estimatedMax: number;
      quotedPrice: number | null;
      technicianNotes: string | null;
      createdAt: string;
      updatedAt: string;
    };
