import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { subscribeLeadFn } from "@/lib/api/leads.functions";

export function Newsletter() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [coupon, setCoupon] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      const res = await subscribeLeadFn({
        data: { email, source: "newsletter" },
      });
      setCoupon(res.couponCode);
      setEmail("");
      toast.success(
        res.alreadySubscribed
          ? "Você já está inscrito! Use o cupom DOUGLAS10."
          : "Inscrição confirmada! Cupom DOUGLAS10 liberado.",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível cadastrar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="border-y border-border bg-gradient-carbon">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-14 md:grid-cols-2 md:items-center md:px-8">
        <div>
          <p className="text-xs uppercase tracking-widest text-primary">Clube VIP Ribeirão Preto</p>
          <h2 className="mt-1 font-display text-3xl font-bold text-foreground md:text-4xl">
            Receba ofertas e novidades
          </h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Cadastre seu e-mail e ganhe <strong className="text-primary">10% OFF</strong> na primeira
            compra além de avisos sobre modelos raros X-Metal.
          </p>
        </div>
        <form onSubmit={onSubmit} className="w-full">
          <div className="flex flex-col gap-3 sm:flex-row">
            <label htmlFor="newsletter-email" className="sr-only">
              Seu melhor e-mail
            </label>
            <input
              id="newsletter-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Seu melhor e-mail"
              className="h-12 flex-1 rounded-full border border-border bg-background px-5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="h-12 rounded-full bg-gradient-ignition px-7 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow transition-transform hover:scale-105 disabled:opacity-50"
            >
              {loading ? "Salvando..." : "Quero receber"}
            </button>
          </div>
          {coupon && (
            <p className="mt-3 text-xs font-semibold text-emerald-400">
              ✓ Pronto! Use o cupom <span className="font-mono font-bold text-primary">{coupon}</span> no carrinho.
            </p>
          )}
          <p className="mt-3 text-[11px] text-muted-foreground">
            Sem spam. Você pode cancelar quando quiser.
          </p>
        </form>
      </div>
    </section>
  );
}
