import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  adminDeleteCouponFn,
  adminUpsertCouponFn,
} from "@/lib/api/admin.functions";
import { formatBRL } from "@/lib/products";
import type { Coupon } from "@/lib/types";

export function AdminCouponsPanel({
  coupons,
  onRefresh,
}: {
  coupons: Coupon[];
  onRefresh: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    code: "",
    type: "percent" as "percent" | "fixed",
    value: "10",
    minOrder: "0",
    maxUses: "100",
    description: "",
    active: true,
    notifyAllCustomers: false,
    editingExisting: false,
  });
  const [saving, setSaving] = useState(false);

  function loadForEdit(c: Coupon) {
    setForm({
      code: c.code,
      type: c.type,
      value: String(c.value),
      minOrder: String(c.minOrder),
      maxUses: c.maxUses != null ? String(c.maxUses) : "",
      description: c.description,
      active: c.active,
      notifyAllCustomers: false,
      editingExisting: true,
    });
  }

  function resetForm() {
    setForm({
      code: "",
      type: "percent",
      value: "10",
      minOrder: "0",
      maxUses: "100",
      description: "",
      active: true,
      notifyAllCustomers: false,
      editingExisting: false,
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminUpsertCouponFn({
        data: {
          code: form.code,
          type: form.type,
          value: Number(form.value),
          minOrder: Number(form.minOrder || 0),
          maxUses: form.maxUses ? Number(form.maxUses) : null,
          active: form.active,
          description: form.description || "Cupom promocional da loja",
          notifyAllCustomers: form.notifyAllCustomers,
        },
      });
      toast.success(
        res.campaignRecipients > 0
          ? `Cupom ${res.coupon.code} salvo e enviado por e-mail para ${res.campaignRecipients} clientes!`
          : `Cupom ${res.coupon.code} salvo com sucesso!`,
      );
      resetForm();
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar cupom.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(c: Coupon) {
    await adminUpsertCouponFn({
      data: {
        code: c.code,
        type: c.type,
        value: c.value,
        minOrder: c.minOrder,
        maxUses: c.maxUses,
        active: !c.active,
        description: c.description,
        notifyAllCustomers: false,
      },
    });
    toast.success(`Cupom ${c.code} ${!c.active ? "ativado" : "desativado"}!`);
    await onRefresh();
  }

  async function handleDelete(c: Coupon) {
    if (!confirm(`Excluir permanentemente o cupom ${c.code}?`)) return;
    await adminDeleteCouponFn({ data: { code: c.code } });
    toast.success(`Cupom ${c.code} excluído.`);
    await onRefresh();
  }

  const valNum = Number(form.value || 0);
  const minNum = Number(form.minOrder || 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
      <div className="space-y-3">
        {coupons.map((c) => (
          <div
            key={c.code}
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xl font-bold text-primary">
                  {c.code}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    c.active
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-red-500/15 text-red-400"
                  }`}
                >
                  {c.active ? "Ativo" : "Inativo"}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {c.description || "Sem descrição"}
              </p>
              <p className="mt-1 text-xs font-semibold text-foreground">
                Desconto:{" "}
                {c.type === "percent" ? `${c.value}% OFF` : `${formatBRL(c.value)} OFF`}{" "}
                · Pedido mínimo: {formatBRL(c.minOrder)} · Usos: {c.uses}
                {c.maxUses ? `/${c.maxUses}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => loadForEdit(c)}
                className="rounded-full border border-primary/50 px-3.5 py-1.5 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground"
              >
                Editar
              </button>
              <button
                type="button"
                onClick={() => handleToggle(c)}
                className="rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold hover:border-primary"
              >
                {c.active ? "Desativar" : "Ativar"}
              </button>
              <button
                type="button"
                onClick={() => handleDelete(c)}
                className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:border-destructive hover:text-destructive"
              >
                Excluir
              </button>
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="h-fit space-y-3.5 rounded-2xl border border-border metal-plate p-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">
            {form.editingExisting ? `Editando ${form.code}` : "Criar Novo Cupom"}
          </h2>
          {form.editingExisting && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-primary hover:underline"
            >
              + Novo cupom
            </button>
          )}
        </div>

        <label className="block text-xs">
          <span className="font-semibold text-muted-foreground">
            Código do Cupom *
          </span>
          <input
            required
            disabled={form.editingExisting}
            placeholder="Ex: VERAO20"
            value={form.code}
            onChange={(e) =>
              setForm({
                ...form,
                code: e.target.value.toUpperCase().replace(/\s+/g, ""),
              })
            }
            className="mt-1 w-full rounded-lg border border-border bg-background px-4 py-2.5 font-mono text-sm uppercase disabled:opacity-60"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs">
            <span className="font-semibold text-muted-foreground">Tipo</span>
            <select
              value={form.type}
              onChange={(e) =>
                setForm({
                  ...form,
                  type: e.target.value as "percent" | "fixed",
                })
              }
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
            >
              <option value="percent">Percentual (%)</option>
              <option value="fixed">Valor Fixo (R$)</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-muted-foreground">
              Valor ({form.type === "percent" ? "%" : "R$"}) *
            </span>
            <input
              required
              type="number"
              step="0.01"
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
              className="mt-1 w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs">
            <span className="font-semibold text-muted-foreground">
              Pedido Mínimo (R$)
            </span>
            <input
              type="number"
              value={form.minOrder}
              onChange={(e) => setForm({ ...form, minOrder: e.target.value })}
              className="mt-1 w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-muted-foreground">
              Limite de Usos
            </span>
            <input
              type="number"
              value={form.maxUses}
              onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
              placeholder="Ilimitado"
              className="mt-1 w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm"
            />
          </label>
        </div>

        <label className="block text-xs">
          <span className="font-semibold text-muted-foreground">Descrição</span>
          <input
            placeholder="Ex: 20% OFF na coleção Oakley"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="mt-1 w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm"
          />
        </label>

        {form.code && valNum > 0 && (
          <div className="rounded-xl border border-primary/40 bg-primary/10 p-3 text-xs text-foreground">
            Prévia: O cupom <strong className="font-mono text-primary">{form.code}</strong> dará{" "}
            <strong>
              {form.type === "percent" ? `${valNum}%` : formatBRL(valNum)} de desconto
            </strong>{" "}
            {minNum > 0
              ? `em compras acima de ${formatBRL(minNum)}.`
              : "sem valor mínimo."}
          </div>
        )}

        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={form.notifyAllCustomers}
            onChange={(e) =>
              setForm({ ...form, notifyAllCustomers: e.target.checked })
            }
          />
          Disparar e-mail promocional automaticamente para todos os clientes
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-full bg-gradient-ignition py-3 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
        >
          {saving ? "Salvando..." : form.editingExisting ? "Salvar Alterações" : "Criar Cupom"}
        </button>
      </form>
    </div>
  );
}
