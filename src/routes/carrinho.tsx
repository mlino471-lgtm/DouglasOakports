import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { getCurrentUserFn } from "@/lib/api/auth.functions";
import {
  calculateShippingFn,
  confirmOrderPaymentFn,
  createOrderFn,
  getEmailPreviewByOrderFn,
  getPaymentConfigPublicFn,
  validateCouponFn,
  verifyInfinitePayOrderFn,
} from "@/lib/api/orders.functions";
import { useCart } from "@/lib/cart";
import { formatBRL, whatsappUrl } from "@/lib/products";
import {
  BUSINESS,
  DELIVERY_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PIX_DISCOUNT_RATE,
} from "@/lib/site";
import type {
  Coupon,
  DeliveryType,
  EmailLog,
  Order,
  PaymentMethod,
  SessionUser,
  ShippingLookupResult,
} from "@/lib/types";

export const Route = createFileRoute("/carrinho")({
  head: () => ({
    meta: [
      { title: "Carrinho & Checkout Completo | Douglas Oakports" },
      { name: "description", content: "Calcule frete exato dos Correios, pague por PIX ou cartão em 12x e acompanhe seu pedido." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { items, hydrated, sessionKey, setQty, remove, subtotal, clear, syncLeadInfo } =
    useCart();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerCpf, setCustomerCpf] = useState("");

  const [cep, setCep] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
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

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("infinitepay_pix");
  const [infinitePayConfigured, setInfinitePayConfigured] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  const [createAccount, setCreateAccount] = useState(false);
  const [accountPassword, setAccountPassword] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [confirmingPix, setConfirmingPix] = useState(false);
  const [completed, setCompleted] = useState<{
    order: Order;
    pixCopyPaste: string | null;
    checkoutUrl?: string | null;
    infinitePayConfigured?: boolean;
    infinitePayError?: string | null;
    emailSent: { id: string; subject: string; toEmail: string } | null;
    orderAccessToken?: string;
  } | null>(null);
  const [emailPreview, setEmailPreview] = useState<EmailLog | null>(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  useEffect(() => {
    getCurrentUserFn()
      .then((u) => {
        setUser(u);
        if (u) {
          setCustomerName((v) => v || u.name);
          setCustomerEmail((v) => v || u.email);
          setCustomerPhone((v) => v || u.phone || "");
          setCustomerCpf((v) => v || u.cpf || "");
          if (u.defaultCep) setCep((v) => v || u.defaultCep || "");
          if (u.defaultAddress) setStreet((v) => v || u.defaultAddress || "");
        }
      })
      .catch(() => {});

    getPaymentConfigPublicFn()
      .then((cfg) => setInfinitePayConfigured(cfg.infinitePayConfigured))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const isReturn = params.get("infinitepay_return") === "1";
    const orderNsu = params.get("order_nsu")?.trim();
    if (!isReturn || !orderNsu) return;

    const transactionNsu = params.get("transaction_nsu");
    const slug = params.get("slug") || params.get("invoice_slug");
    const receiptUrl = params.get("receipt_url");

    setVerifyingPayment(true);
    verifyInfinitePayOrderFn({
      data: {
        code: orderNsu,
        transactionNsu,
        slug,
        receiptUrl,
      },
    })
      .then((res) => {
        setCompleted({
          order: res.order,
          pixCopyPaste: null,
          checkoutUrl: res.order.checkoutUrl,
          infinitePayConfigured: true,
          emailSent: res.emailSent,
        });
        if (res.paid) {
          clear();
          toast.success(res.message);
        } else {
          toast.info(res.message);
        }
      })
      .catch((err) => {
        toast.error(
          err instanceof Error
            ? err.message
            : "Erro ao verificar retorno da InfinitePay.",
        );
      })
      .finally(() => setVerifyingPayment(false));
  }, [clear]);

  useEffect(() => {
    if (customerEmail.includes("@")) {
      syncLeadInfo(customerEmail, customerName);
    }
  }, [customerEmail, customerName, syncLeadInfo]);

  async function handleCalcShipping(customCep?: string) {
    const clean = (customCep ?? cep).replace(/\D/g, "");
    if (clean.length !== 8) {
      toast.error("Informe um CEP válido com 8 dígitos.");
      return;
    }
    setShipLoading(true);
    try {
      const res = await calculateShippingFn({
        data: {
          cep: clean,
          subtotal,
          items: items.map((i) => ({ category: i.category, qty: i.qty })),
        },
      });
      setShipResult(res);
      setCity(res.city);
      setState(res.state);
      if (res.street) setStreet(res.street);
      if (res.neighborhood) setNeighborhood(res.neighborhood);
      if (res.options.length > 0) {
        const preferred =
          res.options.find((o) => o.id === "correios_sedex") ?? res.options[0];
        setDeliveryType(preferred.id);
      }
      toast.success(`Frete calculado para ${res.city} – ${res.state}`);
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
    paymentMethod === "pix" || paymentMethod === "infinitepay_pix"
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
    const fullAddress = [
      street,
      number ? `nº ${number}` : "",
      complement,
      neighborhood ? `— ${neighborhood}` : "",
    ]
      .filter(Boolean)
      .join(", ");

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
          address: fullAddress || undefined,
          city,
          state,
          paymentMethod,
          installments: paymentMethod === "infinitepay_cartao" ? 12 : 1,
          couponCode: appliedCoupon?.coupon.code,
          notes,
          createAccount: !user && createAccount,
          accountPassword: accountPassword || undefined,
          sessionKey,
          items: items.map((i) => ({
            productId: i.productId,
            color: i.color,
            qty: i.qty,
          })),
        },
      });
      setCompleted(res);
      clear();
      if (res.checkoutUrl) {
        toast.success(
          `Pedido ${res.order.code} criado! Prossiga para pagar na InfinitePay.`,
        );
      } else {
        toast.success(`Pedido ${res.order.code} finalizado com sucesso!`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao finalizar pedido.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyInfinitePay() {
    if (!completed) return;
    setVerifyingPayment(true);
    try {
      const res = await verifyInfinitePayOrderFn({
        data: {
          code: completed.order.code,
          accessToken: completed.orderAccessToken,
        },
      });
      setCompleted({
        ...completed,
        order: res.order,
        emailSent: res.emailSent || completed.emailSent,
      });
      if (res.paid) {
        toast.success(res.message);
      } else {
        toast.info(res.message);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao verificar na InfinitePay.",
      );
    } finally {
      setVerifyingPayment(false);
    }
  }

  async function handleConfirmPixNow() {
    if (!completed) return;
    setConfirmingPix(true);
    try {
      const res = await confirmOrderPaymentFn({
        data: {
          code: completed.order.code,
          accessToken: completed.orderAccessToken,
        },
      });
      setCompleted({
        order: res.order,
        pixCopyPaste: null,
        emailSent: res.emailSent,
        orderAccessToken: completed.orderAccessToken,
      });
      toast.success("Pagamento PIX confirmado e e-mail atualizado enviado!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao confirmar PIX.");
    } finally {
      setConfirmingPix(false);
    }
  }

  async function openEmailPreviewModal() {
    if (!completed) return;
    try {
      const log = await getEmailPreviewByOrderFn({
        data: {
          code: completed.order.code,
          accessToken: completed.orderAccessToken,
        },
      });
      if (log) {
        setEmailPreview(log);
        setPreviewModalOpen(true);
      } else {
        toast.info("Prévia de e-mail indisponível.");
      }
    } catch {
      toast.error("Erro ao abrir prévia do e-mail.");
    }
  }

  if (completed) {
    const { order, pixCopyPaste, emailSent } = completed;
    const waText = `Olá! Acabei de fechar o pedido ${order.code} no site.\nTotal: ${formatBRL(order.total)} (${PAYMENT_METHOD_LABELS[order.paymentMethod]}).\nPrevisão de entrega: ${order.estimatedDeliveryDate || "a confirmar"}.\nItens:\n${order.items
      .map((i) => `• ${i.qty}x ${i.name} (${i.color})`)
      .join("\n")}`;

    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:py-16">
        <div className="rounded-3xl border border-emerald-500/40 metal-plate p-7 text-center shadow-glow md:p-10">
          <span className="inline-block rounded-full bg-emerald-500/15 px-4 py-1 text-xs font-bold uppercase tracking-widest text-emerald-400">
            {order.paymentStatus === "aprovado"
              ? "Compra Confirmada com Sucesso!"
              : "Pedido Registrado — Aguardando Pagamento"}
          </span>
          <h1 className="mt-4 font-display text-4xl font-bold">{order.code}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Obrigado por comprar na Douglas Oakports,{" "}
            <strong className="text-foreground">{order.customerName}</strong>!
          </p>

          {order.estimatedDeliveryDate && (
            <div className="mt-6 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                Previsão Exata de Chegada
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-foreground">
                {new Date(`${order.estimatedDeliveryDate}T12:00:00`).toLocaleDateString("pt-BR", {
                  weekday: "long",
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {DELIVERY_TYPE_LABELS[order.deliveryType]}
                {order.shippingProvider ? ` · ${order.shippingProvider}` : ""} ·{" "}
                {(order.packageWeightGrams / 1000).toFixed(2)} kg
              </p>
            </div>
          )}

          <div className="mt-5 rounded-2xl border border-border bg-background/80 p-5 text-left text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Pagamento</span>
              <span className="font-semibold">
                {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                {order.installments > 1 ? ` (${order.installments}x sem juros)` : ""}
              </span>
            </div>
            <div className="mt-2 flex justify-between">
              <span className="text-muted-foreground">Status do pagamento</span>
              <span
                className={`font-bold uppercase ${
                  order.paymentStatus === "aprovado" ? "text-emerald-400" : "text-amber-300"
                }`}
              >
                {order.paymentStatus === "aprovado" ? "✓ Aprovado" : "Aguardando"}
              </span>
            </div>
            <div className="mt-2 flex justify-between border-t border-border pt-2">
              <span className="text-muted-foreground">Total final</span>
              <span className="font-display text-2xl font-bold text-primary">
                {formatBRL(order.total)}
              </span>
            </div>
          </div>

          {order.paymentStatus !== "aprovado" &&
            (completed.checkoutUrl ||
              order.checkoutUrl ||
              order.paymentMethod.startsWith("infinitepay")) && (
              <div className="mt-5 rounded-2xl border border-primary/40 bg-primary/10 p-5 text-left">
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                  Pagamento Seguro via InfinitePay
                </p>
                {completed.checkoutUrl || order.checkoutUrl ? (
                  <>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Clique abaixo para concluir o pagamento na página oficial da{" "}
                      <strong className="text-foreground">InfinitePay</strong> por PIX ou
                      Cartão em até 12x. Assim que aprovado, o status atualiza automaticamente.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <a
                        href={(completed.checkoutUrl || order.checkoutUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-full bg-gradient-ignition px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow hover:opacity-95"
                      >
                        💳 Pagar Agora na InfinitePay →
                      </a>
                      <button
                        type="button"
                        disabled={verifyingPayment}
                        onClick={handleVerifyInfinitePay}
                        className="rounded-full border border-emerald-500/60 bg-emerald-600/20 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-emerald-300 hover:bg-emerald-600 hover:text-white"
                      >
                        {verifyingPayment
                          ? "Verificando..."
                          : "🔄 Já paguei — Verificar"}
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {completed.infinitePayError ||
                      "Para gerar o link automático InfinitePay, acesse Painel Admin → Pagamentos, Correios & SMTP e informe sua InfiniteTag ($handle). Enquanto isso, você pode concluir pelo botão WhatsApp abaixo."}
                  </p>
                )}
              </div>
            )}

          {order.infinitepayReceiptUrl && (
            <div className="mt-4">
              <a
                href={order.infinitepayReceiptUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/50 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-400 hover:bg-emerald-500/20"
              >
                🧾 Ver Comprovante InfinitePay
              </a>
            </div>
          )}

          {pixCopyPaste && order.paymentStatus !== "aprovado" && (
            <div className="mt-5 rounded-2xl border border-primary/40 bg-primary/10 p-5 text-left">
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                PIX Copia e Cola (Chave: {BUSINESS.pixKey})
              </p>
              <p className="mt-2 break-all rounded-lg bg-background p-2.5 font-mono text-[11px] text-muted-foreground">
                {pixCopyPaste}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(pixCopyPaste);
                    toast.success("Código PIX copiado!");
                  }}
                  className="rounded-full border border-primary bg-background px-4 py-2 text-xs font-bold uppercase tracking-wider text-primary"
                >
                  Copiar código PIX
                </button>
                <button
                  type="button"
                  disabled={confirmingPix}
                  onClick={handleConfirmPixNow}
                  className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-emerald-500"
                >
                  {confirmingPix ? "Confirmando..." : "✓ Já paguei — Confirmar PIX agora"}
                </button>
              </div>
            </div>
          )}

          {order.paymentMethod === "boleto" && order.paymentStatus !== "aprovado" && (
            <div className="mt-5 rounded-2xl border border-border bg-background/80 p-4 text-left text-xs">
              <p className="font-bold uppercase text-primary">Linha Digitável do Boleto</p>
              <p className="mt-1 font-mono text-muted-foreground">
                34191.79001 01043.510047 91020.150008 4 992100000{Math.round(order.total * 100)}
              </p>
            </div>
          )}

          {emailSent && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background/70 px-4 py-3 text-left text-xs">
              <div>
                <p className="font-semibold text-emerald-400">
                  ✉ E-mail automático enviado para {emailSent.toEmail}
                </p>
                <p className="text-muted-foreground">{emailSent.subject}</p>
              </div>
              <button
                type="button"
                onClick={openEmailPreviewModal}
                className="rounded-full border border-primary/50 px-3.5 py-1.5 text-[11px] font-bold uppercase text-primary hover:bg-primary hover:text-primary-foreground"
              >
                Visualizar e-mail enviado
              </button>
            </div>
          )}

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/rastrear"
              search={{ codigo: order.code } as never}
              className="rounded-full bg-gradient-ignition px-6 py-3 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
            >
              Acompanhar entrega Correios
            </Link>
            <Link
              to="/conta"
              className="rounded-full border border-border bg-background px-6 py-3 text-xs font-bold uppercase tracking-wider hover:border-primary"
            >
              Minha Conta
            </Link>
            <a
              href={whatsappUrl(waText)}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-emerald-500/50 bg-emerald-500/15 px-5 py-3 text-xs font-bold uppercase tracking-wider text-emerald-300"
            >
              WhatsApp
            </a>
          </div>
        </div>

        {previewModalOpen && emailPreview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            onClick={() => setPreviewModalOpen(false)}
          >
            <div
              className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-border px-5 py-3">
                <div>
                  <p className="text-xs font-bold text-primary">E-mail Automático Enviado</p>
                  <p className="text-sm font-semibold">{emailPreview.subject}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewModalOpen(false)}
                  className="h-8 w-8 rounded-full border border-border text-sm"
                >
                  ✕
                </button>
              </div>
              <iframe
                title="Prévia do E-mail"
                sandbox=""
                srcDoc={emailPreview.htmlBody}
                className="h-[70vh] w-full bg-white"
              />
            </div>
          </div>
        )}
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
      <h1 className="font-display text-4xl font-bold md:text-5xl">Checkout Completo</h1>
      <p className="mt-2 text-muted-foreground">
        Cálculo exato pelos Correios, confirmação automática por e-mail e entrega rápida a partir de Ribeirão Preto – SP.
      </p>

      <form onSubmit={handleCheckout} className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        {/* Coluna Esquerda */}
        <div className="space-y-6">
          {/* Itens */}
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

          {/* 1. Dados do Cliente */}
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-display text-xl font-bold">1. Dados do comprador</h2>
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
                placeholder="E-mail (para envio da confirmação) *"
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
                placeholder="CPF (Nota Fiscal / Correios)"
                className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
            </div>

            {!user && (
              <div className="mt-4 rounded-xl border border-border bg-background/70 p-4">
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={createAccount}
                    onChange={(e) => setCreateAccount(e.target.checked)}
                  />
                  Criar minha conta automaticamente para acompanhar pedidos e receber ofertas
                </label>
                {createAccount && (
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={accountPassword}
                    onChange={(e) => setAccountPassword(e.target.value)}
                    placeholder="Defina uma senha (mínimo 6 dígitos) *"
                    className="mt-3 w-full rounded-lg border border-border bg-card px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
                  />
                )}
              </div>
            )}
          </div>

          {/* 2. Entrega & Frete Exato Correios */}
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-display text-xl font-bold">
              2. Entrega Correios / Ribeirão Preto
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Digite seu CEP para preencher o endereço automaticamente e calcular o valor exato de PAC e SEDEX.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <input
                inputMode="numeric"
                maxLength={9}
                value={cep}
                onChange={(e) => setCep(e.target.value)}
                placeholder="CEP (ex: 01310-100)"
                className="h-11 w-48 rounded-full border border-border bg-background px-4 text-sm focus:border-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleCalcShipping()}
                disabled={shipLoading}
                className="h-11 rounded-full bg-primary px-5 text-xs font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90"
              >
                {shipLoading ? "Calculando..." : "Calcular Correios"}
              </button>
              {shipResult && (
                <span className="self-center font-mono text-xs text-muted-foreground">
                  Peso: {(shipResult.billedWeightGrams / 1000).toFixed(2)} kg · {shipResult.dimensions}
                </span>
              )}
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {(
                shipResult?.options ?? [
                  {
                    id: "retirada_rp" as DeliveryType,
                    label: "Retirada na Oficina — Centro (Ribeirão Preto)",
                    subtitle: BUSINESS.address.street,
                    days: "Pronto em até 2 horas",
                    businessDays: 0,
                    estimatedDate: new Date().toISOString().slice(0, 10),
                    estimatedDateFormatted: "hoje",
                    price: 0,
                    region: "Ribeirão Preto – SP",
                    localRp: true,
                    provider: "Balcão RP",
                    weightGrams: 360,
                    dimensions: "18x12x8 cm",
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
                  <p className="mt-1 text-[11px] font-semibold text-emerald-400">
                    Chega em: {opt.estimatedDateFormatted}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {opt.days} · {opt.provider}
                  </p>
                </button>
              ))}
            </div>

            {deliveryType !== "retirada_rp" && (
              <div className="mt-4 grid gap-3 sm:grid-cols-6">
                <input
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Rua / Avenida *"
                  className="sm:col-span-4 rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
                <input
                  required
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  placeholder="Número *"
                  className="sm:col-span-2 rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
                <input
                  value={complement}
                  onChange={(e) => setComplement(e.target.value)}
                  placeholder="Complemento (Apto, Bloco...)"
                  className="sm:col-span-2 rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
                <input
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="Bairro"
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
                  className="sm:col-span-2 rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* Coluna Direita */}
        <aside className="h-fit space-y-4 rounded-2xl border border-border metal-plate p-6">
          <h2 className="font-display text-2xl font-bold">Resumo &amp; Pagamento</h2>

          {/* Cupom */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Cupom (ex: DOUGLAS10)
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

          {/* Pagamento */}
          <div className="border-t border-border pt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                3. Pagamento InfinitePay
              </p>
              <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary">
                Ambiente Seguro
              </span>
            </div>
            <div className="mt-2 space-y-2">
              {(
                ["infinitepay_pix", "infinitepay_cartao", "whatsapp"] as PaymentMethod[]
              ).map((pm) => (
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
                  {pm === "infinitepay_pix" && (
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-400">
                      −5%
                    </span>
                  )}
                  {pm === "infinitepay_cartao" && (
                    <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[10px] text-primary">
                      12x
                    </span>
                  )}
                </button>
              ))}
            </div>

            {paymentMethod !== "whatsapp" && (
              <div className="mt-3 rounded-xl border border-border bg-background/80 p-3.5 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">
                  💳 Checkout Integrado InfinitePay
                </p>
                <p className="mt-1">
                  Ao finalizar a compra, você será direcionado ao link oficial e criptografado da{" "}
                  <strong>InfinitePay</strong> para pagar com segurança via{" "}
                  {paymentMethod === "infinitepay_pix"
                    ? "PIX com 5% de desconto na hora"
                    : "Cartão de Crédito em até 12x"}
                  . Não pedimos dados do seu cartão neste site.
                </p>
                {!infinitePayConfigured && (
                  <p className="mt-1.5 text-[11px] text-amber-400">
                    Obs.: InfiniteTag ainda não vinculada no Painel Admin (o pedido ficará salvo com opção de WhatsApp até configurar).
                  </p>
                )}
              </div>
            )}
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
            {selectedShipOption && (
              <div className="flex justify-between text-xs text-emerald-400">
                <span>Previsão exata</span>
                <span>{selectedShipOption.estimatedDateFormatted}</span>
              </div>
            )}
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
            {submitting ? "Processando compra..." : "Finalizar Compra"}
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
