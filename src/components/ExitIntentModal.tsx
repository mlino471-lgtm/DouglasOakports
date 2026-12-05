import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { subscribeLeadFn } from "@/lib/api/leads.functions";

export function ExitIntentModal() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (sessionStorage.getItem("do_exit_shown")) return;

    const onLeave = (e: MouseEvent) => {
      if (e.clientY <= 0) {
        sessionStorage.setItem("do_exit_shown", "1");
        setOpen(true);
        document.removeEventListener("mouseout", onLeave);
      }
    };
    document.addEventListener("mouseout", onLeave);
    return () => document.removeEventListener("mouseout", onLeave);
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) return;
    setLoading(true);
    try {
      await subscribeLeadFn({ data: { email, source: "exit_intent" } });
      setSent(true);
      toast.success("Cupom DOUGLAS10 liberado!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar e-mail.");
    } finally {
      setLoading(false);
    }
  }

  function copyCoupon() {
    navigator.clipboard?.writeText("DOUGLAS10");
    toast.success("Cupom DOUGLAS10 copiado!");
  }

  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 animate-fade-in"
      onClick={() => setOpen(false)}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-primary/40 metal-plate shadow-glow animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Fechar"
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-foreground"
        >
          ✕
        </button>
        <div className="p-8 text-center">
          <p className="text-[11px] uppercase tracking-[0.3em] text-primary">Antes de ir...</p>
          <h3 className="mt-2 font-display text-3xl font-bold">
            Leve <span className="text-primary">10% OFF</span>
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Na sua primeira compra. Clique no cupom para copiar:
          </p>
          <button
            type="button"
            onClick={copyCoupon}
            className="mt-3 inline-block rounded-lg border border-primary/50 bg-primary/10 px-4 py-2 font-mono text-lg font-bold text-primary transition-colors hover:bg-primary/20"
          >
            DOUGLAS10
          </button>

          {sent ? (
            <p className="mt-5 text-sm text-emerald-400">
              ✓ Cupom ativado! Aplique DOUGLAS10 no seu carrinho.
            </p>
          ) : (
            <form className="mt-5 flex flex-col gap-2" onSubmit={onSubmit}>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Seu melhor e-mail"
                className="h-11 rounded-full border border-border bg-background px-5 text-sm text-foreground focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="h-11 rounded-full bg-gradient-ignition text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {loading ? "Ativando..." : "Quero meu desconto"}
              </button>
            </form>
          )}
          <p className="mt-3 text-[10px] uppercase tracking-wider text-muted-foreground">
            Sem spam. Cancele quando quiser.
          </p>
        </div>
      </div>
    </div>
  );
}
