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
  role: UserRole;
  defaultCep: string | null;
  defaultAddress: string | null;
};

export type DeliveryType =
  | "retirada_rp"
  | "motoboy_rp"
  | "correios_pac"
  | "correios_sedex";

export type ShippingOption = {
  id: DeliveryType;
  label: string;
  subtitle: string;
  days: string;
  price: number;
  region: string;
  localRp: boolean;
};

export type ShippingLookupResult = {
  cep: string;
  city: string;
  state: string;
  neighborhood?: string;
  street?: string;
  isRibeiraoPreto: boolean;
  options: ShippingOption[];
};

export type PaymentMethod = "pix" | "cartao_credito" | "boleto" | "whatsapp";

export type OrderStatus =
  | "pendente"
  | "confirmado"
  | "preparando"
  | "enviado"
  | "entregue"
  | "cancelado";

export type OrderItem = {
  productId: string;
  slug: string;
  name: string;
  brand: string;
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
  couponCode: string | null;
  subtotal: number;
  discount: number;
  shippingCost: number;
  total: number;
  status: OrderStatus;
  trackingCode: string | null;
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

export type TrackingResult =
  | {
      kind: "order";
      code: string;
      status: OrderStatus;
      customerFirstName: string;
      city: string | null;
      state: string | null;
      deliveryType: DeliveryType;
      paymentMethod: PaymentMethod;
      total: number;
      trackingCode: string | null;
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
