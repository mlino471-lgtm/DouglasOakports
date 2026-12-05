import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { getCurrentUserFn } from "@/lib/api/auth.functions";
import {
  calculateShippingFn,
  createOrderFn,
  validateCouponFn,
} from "@/lib/api/orders.functions";
import { useCart } from "@/lib/cart";
import { formatBRL, whatsappUrl } from "@/lib/products";
import {
  BUSINESS,
  PAYMENT_METHOD_LABELS,
  PIX_DISCOUNT_RATE,
} from "@/lib/site";
import type {
  Coupon,
  DeliveryType,
  Order,
  PaymentMethod,
  ShippingLookupResult,
} from "@/lib/types";

export const Route = createFileRoute("/carrinho")({
  head: () => ({
    meta: [
      { title: "Carrinho & Checkout | Douglas Oakports" },
      { name: "description", content: "Revise seus itens, aplique cupom e finalize seu pedido." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { items, hydrated, setQty, remove, subtotal, clear } = useCart();

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerCpf, setCustomerCpf] = useState("");

  const [cep, setCep] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Ribeirão Preto");
  const [state, setState] = useState("SP");

  const [shipLoading, setShipLoading] = useState(false);
  const [shipResult, setShipResult] = useState<ShippingLookupResult | null>(null);
  const [deliveryType, setDeliveryType] = useState<DeliveryType>("retirada_rp");

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    coupon: Coupon;
    discount: number;
  } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState<{
    order: Order;
    pixCopyPaste: string | null;
  } | null>(null);

  useEffect(() => {
    getCurrentUserFn()
      .then((u) => {
        if (u) {
          setCustomerName((v) => v || u.name);
          setCustomerEmail((v) => v || u.email);
          setCustomerPhone((v) => v || u.phone || "");
          if (u.defaultCep) setCep((v) => v || u.defaultCep || "");
          if (u.defaultAddress) setAddress((v) => v || u.defaultAddress || "");
        }
      })
      .catch(() => {});
  }, []);

  async function handleCalcShipping() {
    const clean = cep.replace(/\D/g, "");
    if (clean.length !== 8) {
      toast.error("Informe um CEP válido com 8 dígitos.");
      return;
    }
    setShipLoading(true);
    try {
      const res = await calculateShippingFn({ data: { cep: clean, subtotal } });
      setShipResult(res);
      setCity(res.city);
      setState(res.state);
      if (res.street && !address) {
        setAddress(`${res.street}${res.neighborhood ? ` — ${res.neighborhood}` : ""}`);
      }
      if (res.options.length > 0) {
        setDeliveryType(res.options[0].id);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao calcular frete.");
    } finally {
      setShipLoading(false);
    }
  }

  async function handleApplyCoupon() {
    if (!couponInput.trim()) return;
    setCouponLoading(true);
    try {
      const res = await validateCouponFn({
        data: { code: couponInput.trim(), subtotal },
      });
      setAppliedCoupon(res);
      toast.success(`Cupom ${res.coupon.code} aplicado!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cupom inválido.");
    } finally {
      setCouponLoading(false);
    }
  }

  const couponDiscount = appliedCoupon?.discount ?? 0;
  const afterCoupon = Math.max(0, subtotal - couponDiscount);
  const pixDiscount =
    paymentMethod === "pix"
      ? Math.round(afterCoupon * PIX_DISCOUNT_RATE * 100) / 100
      : 0;
  const selectedShipOption = shipResult?.options.find((o) => o.id === deliveryType);
  const shippingCost =
    deliveryType === "retirada_rp" ? 0 : (selectedShipOption?.price ?? 0);
  const total = Math.max(0, afterCoupon - pixDiscount + shippingCost);

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    if (deliveryType !== "retirada_rp" && !shipResult) {
      toast.error("Calcule o frete pelo CEP antes de finalizar.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await createOrderFn({
        data: {
          customerName,
          customerEmail,
          customerPhone,
          customerCpf,
          deliveryType,
          cep: cep || undefined,
          address: address || undefined,
          city,
          state,
          paymentMethod,
          couponCode: appliedCoupon?.coupon.code,
          notes,
          items: items.map((i) => ({
            productId: i.productId,
            color: i.color,
            qty: i.qty,
          })),
        },
      });
      setCompleted(res);
      clear();
      toast.success(`Pedido ${res.order.code} confirmado!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao finalizar pedido.");
    } finally {
      setSubmitting(false);
    }
  }

  if (completed) {
    const { order, pixCopyPaste } = completed;
    const waText = `Olá! Acabei de fechar o pedido ${order.code} no site.\nTotal: ${formatBRL(order.total)} (${PAYMENT_METHOD_LABELS[order.paymentMethod]}).\nItens:\n${order.items
      .map((i) => `• ${i.qty}x ${i.name} (${i.color})`)
      .join("\n")}`;

    return (
      <div className="mx-auto max-w-2xl px-4 py-14 md:py-20">
        <div className="rounded-3xl border border-emerald-500/40 metal-plate p-8 text-center shadow-glow">
          <span className="inline-block rounded-full bg-emerald-500/15 px-4 py-1 text-xs font-bold uppercase tracking-widest text-emerald-400">
            Pedido Registrado
          </span>
          <h1 className="mt-4 font-display text-4xl font-bold">{order.code}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Obrigado, <strong className="text-foreground">{order.customerName}</strong>! Seu pedido foi salvo no sistema com estoque reservado.
          </p>

          <div className="mt-6 rounded-2xl border border-border bg-background/80 p-5 text-left text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Pagamento</span>
              <span className="font-semibold">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
            </div>
            <div className="mt-2 flex justify-between">
              <span className="text-muted-foreground">Total final</span>
              <span className="font-display text-xl font-bold text-primary">
                {formatBRL(order.total)}
              </span>
            </div>
          </div>

          {pixCopyPaste && (
            <div className="mt-5 rounded-2xl border border-primary/40 bg-primary/10 p-4 text-left">
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                PIX Copia e Cola (Chave: {BUSINESS.pixKey})
              </p>
              <p className="mt-2 break-all rounded-lg bg-background p-2.5 font-mono text-[11px] text-muted-foreground">
                {pixCopyPaste}
              </p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(pixCopyPaste);
                  toast.success("Código PIX copiado!");
                }}
                className="mt-3 rounded-full bg-primary px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-primary-foreground"
              >
                Copiar código PIX
              </button>
            </div>
          )}

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/rastrear"
              search={{ codigo: order.code } as never}
              className="rounded-full bg-gradient-ignition px-6 py-3 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
            >
              Acompanhar pedido
            </Link>
            <a
              href={whatsappUrl(waText)}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-emerald-500/50 bg-emerald-500/15 px-6 py-3 text-xs font-bold uppercase tracking-wider text-emerald-300"
            >
              Confirmar no WhatsApp
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center text-sm text-muted-foreground">
        Carregando seu carrinho...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center md:py-28">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-card text-3xl">
          🛒
        </div>
        <h1 className="mt-6 font-display text-3xl font-bold">Seu carrinho está vazio</h1>
        <p className="mt-2 text-muted-foreground">
          Explore nosso catálogo de óculos Oakley, Ray-Ban, lentes de reposição e kits.
        </p>
        <Link
          to="/loja"
          className="mt-6 inline-flex items-center justify-center rounded-full bg-gradient-ignition px-7 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
        >
          Ir para a loja
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 md:px-8 md:py-14">
      <h1 className="font-display text-4xl font-bold md:text-5xl">Carrinho &amp; Checkout</h1>
      <p className="mt-2 text-muted-foreground">
        Finalize direto no sistema ou retire hoje na nossa loja no Centro de Ribeirão Preto.
      </p>

      <form onSubmit={handleCheckout} className="mt-8 grid gap-8 lg:grid-cols-[1.35fr_1fr]">
        {/* Coluna Esquerda: Itens + Dados + Entrega */}
        <div className="space-y-6">
          <div className="space-y-3">
            {items.map((i) => (
              <div
                key={`${i.productId}-${i.color}`}
                className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-4"
              >
                <img
                  src={i.imageUrl}
                  alt={i.name}
                  className="h-20 w-28 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    {i.brand}
                  </p>
                  <Link
                    to="/produto/$slug"
                    params={{ slug: i.slug }}
                    className="font-display text-lg font-semibold hover:text-primary"
                  >
                    {i.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">Cor: {i.color}</p>
                </div>
                <div className="flex items-center rounded-full border border-border">
                  <button
                    type="button"
                    onClick={() => setQty(i.productId, i.color, i.qty - 1)}
                    className="h-9 w-9 text-base font-bold text-muted-foreground hover:text-primary"
                  >
                    −
                  </button>
                  <span className="w-6 text-center text-sm font-semibold">{i.qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty(i.productId, i.color, i.qty + 1)}
                    className="h-9 w-9 text-base font-bold text-muted-foreground hover:text-primary"
                  >
                    +
                  </button>
                </div>
                <div className="text-right">
                  <p className="font-display text-lg font-bold text-primary">
                    {formatBRL(i.price * i.qty)}
                  </p>
                  <button
                    type="button"
                    onClick={() => remove(i.productId, i.color)}
                    className="text-xs text-muted-foreground hover:text-destructive"
                  >
                    Remover
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Dados do Cliente */}
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-display text-xl font-bold">1. Seus dados</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nome completo *"
                className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
              <input
                required
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="E-mail *"
                className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
              <input
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="WhatsApp (16) 99999-9999 *"
                className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
              <input
                value={customerCpf}
                onChange={(e) => setCustomerCpf(e.target.value)}
                placeholder="CPF (para Nota Fiscal - opcional)"
                className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          {/* Entrega */}
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-display text-xl font-bold">2. Entrega ou Retirada em Ribeirão Preto</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              <input
                inputMode="numeric"
                maxLength={9}
                value={cep}
                onChange={(e) => setCep(e.target.value)}
                placeholder="CEP (ex: 14010-080)"
                className="h-11 w-48 rounded-full border border-border bg-background px-4 text-sm focus:border-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCalcShipping}
                disabled={shipLoading}
                className="h-11 rounded-full border border-primary bg-primary/15 px-5 text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary hover:text-primary-foreground"
              >
                {shipLoading ? "Calculando..." : "Calcular opções"}
              </button>
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {(
                shipResult?.options ?? [
                  {
                    id: "retirada_rp" as DeliveryType,
                    label: "Retirada na Oficina — Centro (Ribeirão Preto)",
                    subtitle: BUSINESS.address.street,
                    days: "Pronto em até 2 horas",
                    price: 0,
                    region: "Ribeirão Preto – SP",
                    localRp: true,
                  },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDeliveryType(opt.id)}
                  className={`rounded-xl border p-3.5 text-left transition-colors ${
                    deliveryType === opt.id
                      ? "border-primary bg-primary/15"
                      : "border-border bg-background/70"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-foreground">{opt.label}</p>
                    <span className="font-display text-sm font-bold text-primary">
                      {opt.price === 0 ? "GRÁTIS" : formatBRL(opt.price)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-emerald-400">{opt.days}</p>
                </button>
              ))}
            </div>

            {deliveryType !== "retirada_rp" && (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <input
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Rua, número, complemento e bairro *"
                  className="sm:col-span-2 rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
                <input
                  required
                  value={`${city}${state ? ` / ${state}` : ""}`}
                  onChange={(e) => {
                    const [c, s] = e.target.value.split("/").map((x) => x.trim());
                    setCity(c || "");
                    setState(s || "");
                  }}
                  placeholder="Cidade / UF"
                  className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* Coluna Direita: Cupom + Pagamento + Resumo */}
        <aside className="h-fit space-y-4 rounded-2xl border border-border metal-plate p-6">
          <h2 className="font-display text-2xl font-bold">Resumo do pedido</h2>

          {/* Cupom */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Cupom de desconto (ex: DOUGLAS10)
            </p>
            <div className="mt-2 flex gap-2">
              <input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="CÓDIGO"
                className="h-10 flex-1 rounded-full border border-border bg-background px-4 font-mono text-xs uppercase focus:border-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={handleApplyCoupon}
                disabled={couponLoading}
                className="h-10 rounded-full border border-primary px-4 text-xs font-bold uppercase text-primary hover:bg-primary hover:text-primary-foreground"
              >
                Aplicar
              </button>
            </div>
            {appliedCoupon && (
              <p className="mt-1.5 text-xs text-emerald-400">
                ✓ {appliedCoupon.coupon.code} ativo (−{formatBRL(appliedCoupon.discount)})
              </p>
            )}
          </div>

          {/* Forma de pagamento */}
          <div className="border-t border-border pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              3. Forma de pagamento
            </p>
            <div className="mt-2 space-y-2">
              {(["pix", "cartao_credito", "boleto", "whatsapp"] as PaymentMethod[]).map(
                (pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setPaymentMethod(pm)}
                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-2.5 text-left text-xs font-semibold ${
                      paymentMethod === pm
                        ? "border-primary bg-primary/15 text-foreground"
                        : "border-border bg-background/70 text-muted-foreground"
                    }`}
                  >
                    <span>{PAYMENT_METHOD_LABELS[pm]}</span>
                    {pm === "pix" && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-400">
                        −5%
                      </span>
                    )}
                  </button>
                ),
              )}
            </div>
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Observações do pedido (opcional)"
            className="w-full resize-none rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs focus:border-primary focus:outline-none"
          />

          <div className="space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatBRL(subtotal)}</span>
            </div>
            {couponDiscount > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span>Cupom ({appliedCoupon?.coupon.code})</span>
                <span>− {formatBRL(couponDiscount)}</span>
              </div>
            )}
            {pixDiscount > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span>Desconto PIX (5%)</span>
                <span>− {formatBRL(pixDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Frete / Entrega</span>
              <span>{shippingCost === 0 ? "Grátis" : formatBRL(shippingCost)}</span>
            </div>
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-sm uppercase tracking-wider text-muted-foreground">Total</span>
              <span className="font-display text-3xl font-bold text-primary">
                {formatBRL(total)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center rounded-full bg-gradient-ignition px-6 py-3.5 text-sm font-bold uppercase tracking-wider text-primary-foreground shadow-glow hover:opacity-95 disabled:opacity-50"
          >
            {submitting ? "Processando pedido..." : "Confirmar Pedido"}
          </button>

          <Link
            to="/loja"
            className="block text-center text-xs text-muted-foreground hover:text-primary"
          >
            ← Continuar comprando
          </Link>
        </aside>
      </form>
    </div>
  );
}
