import { useState, type FormEvent } from "react";
import { calculateShippingFn } from "@/lib/api/orders.functions";
import { formatBRL } from "@/lib/products";
import type { ShippingLookupResult } from "@/lib/types";

export function ShippingCalc({ subtotal = 0 }: { subtotal?: number }) {
  const [cep, setCep] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ShippingLookupResult | null>(null);

  async function handleCalc(e: FormEvent) {
    e.preventDefault();
    const clean = cep.replace(/\D/g, "");
    if (clean.length !== 8) {
      setError("Informe um CEP válido com 8 dígitos (ex: 14010-080).");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await calculateShippingFn({ data: { cep: clean, subtotal } });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao consultar CEP.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-12 md:px-8">
      <div className="rounded-3xl border border-border metal-plate p-6 md:p-8">
        <div className="grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="text-xs uppercase tracking-widest text-primary">
              Frete &amp; Retirada em Ribeirão Preto
            </p>
            <h3 className="mt-1 font-display text-2xl font-bold md:text-3xl">
              Calcule prazo e entrega para seu CEP
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Retirada grátis no Centro de Ribeirão Preto, motoboy expresso local e Correios segurado para todo o Brasil.
            </p>
          </div>
          <form onSubmit={handleCalc} className="flex flex-col gap-2">
            <div className="flex gap-2">
              <input
                inputMode="numeric"
                placeholder="Ex: 14010-080"
                value={cep}
                maxLength={9}
                onChange={(e) => setCep(e.target.value)}
                className="h-12 w-48 rounded-full border border-border bg-background px-5 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="h-12 rounded-full bg-gradient-ignition px-6 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow hover:opacity-95 disabled:opacity-50"
              >
                {loading ? "Calculando..." : "Calcular"}
              </button>
            </div>
            {error && <p className="text-xs text-destructive">{error}</p>}
          </form>
        </div>

        {result && (
          <div className="mt-6 border-t border-border pt-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Destino identificado:{" "}
              <span className="text-foreground">
                {result.street ? `${result.street}, ` : ""}
                {result.neighborhood ? `${result.neighborhood} · ` : ""}
                {result.city} – {result.state} ({result.cep})
              </span>
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {result.options.map((opt) => (
                <div
                  key={opt.id}
                  className={`rounded-2xl border p-4 ${
                    opt.localRp
                      ? "border-primary/50 bg-primary/10"
                      : "border-border bg-background/70"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-foreground">{opt.label}</p>
                    <span className="shrink-0 font-display text-sm font-bold text-primary">
                      {opt.price === 0 ? "GRÁTIS" : formatBRL(opt.price)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] font-semibold text-emerald-400">
                    {opt.days}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{opt.subtitle}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
