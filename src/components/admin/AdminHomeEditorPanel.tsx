import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import {
  adminResetSiteContentFn,
  adminSaveSiteContentFn,
} from "@/lib/api/cms.functions";
import { useSiteContent, type SiteContent } from "@/lib/site-content";
import type { Product } from "@/lib/types";
import { ImagePickerField } from "./ImagePickerField";

type SectionKey =
  | "promoBar"
  | "hero"
  | "trustBar"
  | "beforeAfter"
  | "categories"
  | "banners"
  | "recentRepairs"
  | "testimonials"
  | "faqs"
  | "business";

const SECTIONS: Array<{ key: SectionKey; icon: string; title: string; hint: string }> = [
  { key: "hero", icon: "🏠", title: "Capa Principal (Hero)", hint: "Título grande, foto de fundo, botões e destaque" },
  { key: "promoBar", icon: "📢", title: "Barra Vermelha do Topo", hint: "Frases rotativas de promoção" },
  { key: "trustBar", icon: "🛡️", title: "Selos de Confiança", hint: "4 selos abaixo da capa" },
  { key: "beforeAfter", icon: "✨", title: "Antes & Depois da Reforma", hint: "Comparador interativo e texto da bancada" },
  { key: "categories", icon: "🗂️", title: "Cards de Categorias", hint: "Óculos, Lentes e Acessórios" },
  { key: "banners", icon: "🔍", title: "Banners Identificar & Oficina", hint: "Textos das chamadas da página inicial" },
  { key: "recentRepairs", icon: "🔧", title: "Reformas Recentes", hint: "Galeria de serviços da oficina" },
  { key: "testimonials", icon: "⭐", title: "Avaliações de Clientes", hint: "Depoimentos exibidos na página inicial" },
  { key: "faqs", icon: "❓", title: "Perguntas Frequentes (FAQ)", hint: "Dúvidas e respostas da loja" },
  { key: "business", icon: "📍", title: "Dados da Loja & Rodapé", hint: "WhatsApp, endereço, horários, PIX e redes" },
];

export function AdminHomeEditorPanel({ products }: { products: Product[] }) {
  const { content, setContent } = useSiteContent();
  const router = useRouter();
  const [draft, setDraft] = useState<SiteContent>(() =>
    structuredClone(content),
  );
  const [activeSection, setActiveSection] = useState<SectionKey>("hero");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  function updateDraft(updater: (prev: SiteContent) => SiteContent) {
    setDraft((prev) => updater(structuredClone(prev)));
    setDirty(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const saved = await adminSaveSiteContentFn({ data: { content: draft } });
      setContent(saved);
      setDraft(structuredClone(saved));
      setDirty(false);
      await router.invalidate();
      toast.success("Página inicial e dados da loja salvos e publicados!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    if (!confirm("Restaurar todos os textos e fotos da página inicial para o padrão original?")) {
      return;
    }
    setSaving(true);
    try {
      const reset = await adminResetSiteContentFn();
      setContent(reset);
      setDraft(structuredClone(reset));
      setDirty(false);
      await router.invalidate();
      toast.success("Página inicial restaurada para o padrão!");
    } catch {
      toast.error("Erro ao restaurar padrão.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Barra superior de ações */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl font-bold">
              Editor Visual da Página Inicial
            </h2>
            {dirty && (
              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                Alterações não salvas
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Escolha uma seção à esquerda, edite qualquer texto ou foto e clique em Salvar.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-border bg-background px-4 py-2 text-xs font-bold uppercase hover:border-primary"
          >
            👁️ Abrir Site
          </a>
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="rounded-full border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-destructive"
          >
            ↺ Restaurar Padrão
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-full bg-gradient-ignition px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow hover:opacity-95"
          >
            {saving ? "Salvando..." : "💾 Salvar Página Inicial"}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[270px_1fr]">
        {/* Navegação das seções */}
        <div className="space-y-1.5 rounded-2xl border border-border bg-card p-3 h-fit">
          {SECTIONS.map((s) => {
            const active = activeSection === s.key;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setActiveSection(s.key)}
                className={`flex w-full items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground shadow"
                    : "hover:bg-background text-foreground"
                }`}
              >
                <span className="text-base">{s.icon}</span>
                <div className="min-w-0">
                  <p className="text-xs font-bold leading-tight">{s.title}</p>
                  <p
                    className={`mt-0.5 truncate text-[10px] ${
                      active ? "text-primary-foreground/80" : "text-muted-foreground"
                    }`}
                  >
                    {s.hint}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Formulário da seção ativa */}
        <div className="rounded-2xl border border-border bg-card p-6 space-y-5">
          {activeSection === "hero" && (
            <>
              <SectionTitle
                title="Capa Principal (Banner Hero)"
                subtitle="É a primeira coisa que o cliente vê ao entrar na loja."
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Etiqueta superior (Badge)"
                  value={draft.hero.badge}
                  onChange={(v) =>
                    updateDraft((d) => ({ ...d, hero: { ...d.hero, badge: v } }))
                  }
                />
                <Field
                  label="Selo do card em destaque"
                  value={draft.hero.featuredBadge}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      hero: { ...d.hero, featuredBadge: v },
                    }))
                  }
                />
                <Field
                  label="Título — Linha 1"
                  value={draft.hero.titleLine1}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      hero: { ...d.hero, titleLine1: v },
                    }))
                  }
                />
                <Field
                  label="Título — Parte em Vermelho"
                  value={draft.hero.titleHighlight}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      hero: { ...d.hero, titleHighlight: v },
                    }))
                  }
                />
              </div>
              <TextAreaField
                label="Texto de apresentação (Subtítulo)"
                value={draft.hero.subtitle}
                onChange={(v) =>
                  updateDraft((d) => ({ ...d, hero: { ...d.hero, subtitle: v } }))
                }
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Botão Principal (Texto)"
                  value={draft.hero.ctaPrimaryText}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      hero: { ...d.hero, ctaPrimaryText: v },
                    }))
                  }
                />
                <Field
                  label="Botão Secundário (Texto)"
                  value={draft.hero.ctaSecondaryText}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      hero: { ...d.hero, ctaSecondaryText: v },
                    }))
                  }
                />
              </div>

              <label className="block text-xs">
                <span className="font-semibold text-muted-foreground">
                  Produto exibido no Card Principal da Capa
                </span>
                <select
                  value={draft.hero.featuredProductSlug}
                  onChange={(e) =>
                    updateDraft((d) => ({
                      ...d,
                      hero: { ...d.hero, featuredProductSlug: e.target.value },
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.brand} — {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <ImagePickerField
                label="Foto de Fundo da Capa"
                value={draft.hero.backgroundImage}
                onChange={(url) =>
                  updateDraft((d) => ({
                    ...d,
                    hero: { ...d.hero, backgroundImage: url },
                  }))
                }
              />

              <div className="grid gap-3 sm:grid-cols-3">
                <Field
                  label="Faixa Vermelha — Título"
                  value={draft.hero.expressTitle}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      hero: { ...d.hero, expressTitle: v },
                    }))
                  }
                />
                <Field
                  label="Faixa Vermelha — Subtítulo"
                  value={draft.hero.expressSubtitle}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      hero: { ...d.hero, expressSubtitle: v },
                    }))
                  }
                />
                <Field
                  label="Faixa Vermelha — Etiqueta"
                  value={draft.hero.expressTag}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      hero: { ...d.hero, expressTag: v },
                    }))
                  }
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  3 Números de Destaque
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {draft.hero.stats.map((st, idx) => (
                    <div
                      key={idx}
                      className="space-y-2 rounded-xl border border-border bg-background/60 p-3"
                    >
                      <input
                        value={st.value}
                        onChange={(e) =>
                          updateDraft((d) => {
                            d.hero.stats[idx].value = e.target.value;
                            return d;
                          })
                        }
                        placeholder="Ex: 100%"
                        className="w-full rounded border border-border bg-card px-2.5 py-1.5 text-sm font-bold text-primary"
                      />
                      <input
                        value={st.label}
                        onChange={(e) =>
                          updateDraft((d) => {
                            d.hero.stats[idx].label = e.target.value;
                            return d;
                          })
                        }
                        placeholder="Ex: Originais + NF"
                        className="w-full rounded border border-border bg-card px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeSection === "promoBar" && (
            <>
              <div className="flex items-center justify-between">
                <SectionTitle
                  title="Barra Promocional do Topo"
                  subtitle="Frases que ficam girando no topo vermelho do site."
                />
                <ToggleSwitch
                  checked={draft.promoBar.enabled}
                  onChange={(checked) =>
                    updateDraft((d) => ({
                      ...d,
                      promoBar: { ...d.promoBar, enabled: checked },
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                {draft.promoBar.messages.map((msg, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      value={msg}
                      onChange={(e) =>
                        updateDraft((d) => {
                          d.promoBar.messages[idx] = e.target.value;
                          return d;
                        })
                      }
                      className="flex-1 rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft((d) => {
                          d.promoBar.messages = d.promoBar.messages.filter(
                            (_, i) => i !== idx,
                          );
                          return d;
                        })
                      }
                      className="rounded-lg border border-border px-3 text-xs hover:text-destructive"
                    >
                      Remover
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateDraft((d) => {
                      d.promoBar.messages.push("🔥 Nova promoção imperdível!");
                      return d;
                    })
                  }
                  className="rounded-full border border-primary px-4 py-1.5 text-xs font-bold text-primary"
                >
                  + Adicionar frase
                </button>
              </div>
            </>
          )}

          {activeSection === "trustBar" && (
            <>
              <div className="flex items-center justify-between">
                <SectionTitle
                  title="Selos de Confiança"
                  subtitle="4 itens exibidos logo abaixo da capa."
                />
                <ToggleSwitch
                  checked={draft.trustBar.enabled}
                  onChange={(checked) =>
                    updateDraft((d) => ({
                      ...d,
                      trustBar: { ...d.trustBar, enabled: checked },
                    }))
                  }
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {draft.trustBar.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 rounded-xl border border-border bg-background/60 p-3.5"
                  >
                    <Field
                      label={`Selo ${idx + 1} — Título`}
                      value={item.title}
                      onChange={(v) =>
                        updateDraft((d) => {
                          d.trustBar.items[idx].title = v;
                          return d;
                        })
                      }
                    />
                    <Field
                      label="Descrição curta"
                      value={item.desc}
                      onChange={(v) =>
                        updateDraft((d) => {
                          d.trustBar.items[idx].desc = v;
                          return d;
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            </>
          )}

          {activeSection === "beforeAfter" && (
            <>
              <div className="flex items-center justify-between">
                <SectionTitle
                  title="Seção Antes & Depois"
                  subtitle="Comparador visual de restauração de óculos."
                />
                <ToggleSwitch
                  checked={draft.beforeAfter.enabled}
                  onChange={(checked) =>
                    updateDraft((d) => ({
                      ...d,
                      beforeAfter: { ...d.beforeAfter, enabled: checked },
                    }))
                  }
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Etiqueta superior"
                  value={draft.beforeAfter.kicker}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      beforeAfter: { ...d.beforeAfter, kicker: v },
                    }))
                  }
                />
                <Field
                  label="Título"
                  value={draft.beforeAfter.title}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      beforeAfter: { ...d.beforeAfter, title: v },
                    }))
                  }
                />
              </div>
              <TextAreaField
                label="Subtítulo"
                value={draft.beforeAfter.subtitle}
                onChange={(v) =>
                  updateDraft((d) => ({
                    ...d,
                    beforeAfter: { ...d.beforeAfter, subtitle: v },
                  }))
                }
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <ImagePickerField
                  label="Foto ANTES"
                  value={draft.beforeAfter.beforeImage}
                  onChange={(url) =>
                    updateDraft((d) => ({
                      ...d,
                      beforeAfter: { ...d.beforeAfter, beforeImage: url },
                    }))
                  }
                />
                <ImagePickerField
                  label="Foto DEPOIS"
                  value={draft.beforeAfter.afterImage}
                  onChange={(url) =>
                    updateDraft((d) => ({
                      ...d,
                      beforeAfter: { ...d.beforeAfter, afterImage: url },
                    }))
                  }
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Título do Card Lateral"
                  value={draft.beforeAfter.cardTitle}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      beforeAfter: { ...d.beforeAfter, cardTitle: v },
                    }))
                  }
                />
                <Field
                  label="Texto do Botão"
                  value={draft.beforeAfter.ctaText}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      beforeAfter: { ...d.beforeAfter, ctaText: v },
                    }))
                  }
                />
                <Field
                  label="Serviços aplicados"
                  value={draft.beforeAfter.servicesApplied}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      beforeAfter: { ...d.beforeAfter, servicesApplied: v },
                    }))
                  }
                />
                <Field
                  label="Prazo médio"
                  value={draft.beforeAfter.turnaround}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      beforeAfter: { ...d.beforeAfter, turnaround: v },
                    }))
                  }
                />
              </div>
            </>
          )}

          {activeSection === "categories" && (
            <>
              <div className="flex items-center justify-between">
                <SectionTitle
                  title="Cards de Categorias"
                  subtitle="Os 3 blocos de entrada da loja."
                />
                <ToggleSwitch
                  checked={draft.categories.enabled}
                  onChange={(checked) =>
                    updateDraft((d) => ({
                      ...d,
                      categories: { ...d.categories, enabled: checked },
                    }))
                  }
                />
              </div>
              <div className="space-y-4">
                {draft.categories.items.map((cat, idx) => (
                  <div
                    key={idx}
                    className="space-y-3 rounded-xl border border-border bg-background/60 p-4"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field
                        label="Título"
                        value={cat.label}
                        onChange={(v) =>
                          updateDraft((d) => {
                            d.categories.items[idx].label = v;
                            return d;
                          })
                        }
                      />
                      <Field
                        label="Descrição"
                        value={cat.desc}
                        onChange={(v) =>
                          updateDraft((d) => {
                            d.categories.items[idx].desc = v;
                            return d;
                          })
                        }
                      />
                    </div>
                    <ImagePickerField
                      label={`Foto — ${cat.label}`}
                      value={cat.image}
                      onChange={(url) =>
                        updateDraft((d) => {
                          d.categories.items[idx].image = url;
                          return d;
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            </>
          )}

          {activeSection === "banners" && (
            <>
              <SectionTitle
                title="Banners Identificar Modelo & Oficina"
                subtitle="Edite os textos das chamadas de serviço na página inicial."
              />
              <div className="space-y-4 rounded-xl border border-border bg-background/60 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold">Banner Identificar Modelo</p>
                  <ToggleSwitch
                    checked={draft.identifyBanner.enabled}
                    onChange={(checked) =>
                      updateDraft((d) => ({
                        ...d,
                        identifyBanner: { ...d.identifyBanner, enabled: checked },
                      }))
                    }
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Título"
                    value={draft.identifyBanner.title}
                    onChange={(v) =>
                      updateDraft((d) => ({
                        ...d,
                        identifyBanner: { ...d.identifyBanner, title: v },
                      }))
                    }
                  />
                  <Field
                    label="Destaque em vermelho"
                    value={draft.identifyBanner.titleHighlight}
                    onChange={(v) =>
                      updateDraft((d) => ({
                        ...d,
                        identifyBanner: { ...d.identifyBanner, titleHighlight: v },
                      }))
                    }
                  />
                </div>
                <TextAreaField
                  label="Descrição"
                  value={draft.identifyBanner.subtitle}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      identifyBanner: { ...d.identifyBanner, subtitle: v },
                    }))
                  }
                />
                <Field
                  label="Texto do botão"
                  value={draft.identifyBanner.ctaText}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      identifyBanner: { ...d.identifyBanner, ctaText: v },
                    }))
                  }
                />
              </div>

              <div className="space-y-4 rounded-xl border border-border bg-background/60 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold">Seção Oficina de Manutenção</p>
                  <ToggleSwitch
                    checked={draft.workshopSection.enabled}
                    onChange={(checked) =>
                      updateDraft((d) => ({
                        ...d,
                        workshopSection: { ...d.workshopSection, enabled: checked },
                      }))
                    }
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Título"
                    value={draft.workshopSection.title}
                    onChange={(v) =>
                      updateDraft((d) => ({
                        ...d,
                        workshopSection: { ...d.workshopSection, title: v },
                      }))
                    }
                  />
                  <Field
                    label="Destaque em vermelho"
                    value={draft.workshopSection.titleHighlight}
                    onChange={(v) =>
                      updateDraft((d) => ({
                        ...d,
                        workshopSection: {
                          ...d.workshopSection,
                          titleHighlight: v,
                        },
                      }))
                    }
                  />
                </div>
                <TextAreaField
                  label="Texto"
                  value={draft.workshopSection.subtitle}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      workshopSection: { ...d.workshopSection, subtitle: v },
                    }))
                  }
                />
              </div>
            </>
          )}

          {activeSection === "recentRepairs" && (
            <>
              <div className="flex items-center justify-between">
                <SectionTitle
                  title="Galeria de Reformas Recentes"
                  subtitle="Adicione ou edite exemplos de serviços feitos na oficina."
                />
                <ToggleSwitch
                  checked={draft.recentRepairs.enabled}
                  onChange={(checked) =>
                    updateDraft((d) => ({
                      ...d,
                      recentRepairs: { ...d.recentRepairs, enabled: checked },
                    }))
                  }
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Etiqueta"
                  value={draft.recentRepairs.kicker}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      recentRepairs: { ...d.recentRepairs, kicker: v },
                    }))
                  }
                />
                <Field
                  label="Título da seção"
                  value={draft.recentRepairs.title}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      recentRepairs: { ...d.recentRepairs, title: v },
                    }))
                  }
                />
              </div>
              <div className="space-y-4">
                {draft.recentRepairs.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="space-y-3 rounded-xl border border-border bg-background/60 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-primary">
                        Reforma #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((d) => {
                            d.recentRepairs.items = d.recentRepairs.items.filter(
                              (_, i) => i !== idx,
                            );
                            return d;
                          })
                        }
                        className="text-xs text-muted-foreground hover:text-destructive"
                      >
                        Remover
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Field
                        label="Modelo"
                        value={item.model}
                        onChange={(v) =>
                          updateDraft((d) => {
                            d.recentRepairs.items[idx].model = v;
                            return d;
                          })
                        }
                      />
                      <Field
                        label="Serviço feito"
                        value={item.desc}
                        onChange={(v) =>
                          updateDraft((d) => {
                            d.recentRepairs.items[idx].desc = v;
                            return d;
                          })
                        }
                      />
                      <Field
                        label="Prazo"
                        value={item.time}
                        onChange={(v) =>
                          updateDraft((d) => {
                            d.recentRepairs.items[idx].time = v;
                            return d;
                          })
                        }
                      />
                    </div>
                    <ImagePickerField
                      label="Foto do serviço"
                      value={item.image}
                      onChange={(url) =>
                        updateDraft((d) => {
                          d.recentRepairs.items[idx].image = url;
                          return d;
                        })
                      }
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateDraft((d) => {
                      d.recentRepairs.items.push({
                        model: "Oakley Penny X-Metal",
                        desc: "Troca de pinos e lentes",
                        time: "2 dias úteis",
                        image: "/images/workshop-repair.jpg",
                        servico: "troca_lentes",
                      });
                      return d;
                    })
                  }
                  className="rounded-full border border-primary px-4 py-2 text-xs font-bold text-primary"
                >
                  + Adicionar reforma
                </button>
              </div>
            </>
          )}

          {activeSection === "testimonials" && (
            <>
              <div className="flex items-center justify-between">
                <SectionTitle
                  title="Avaliações de Clientes"
                  subtitle="Edite, adicione ou remova depoimentos."
                />
                <ToggleSwitch
                  checked={draft.testimonials.enabled}
                  onChange={(checked) =>
                    updateDraft((d) => ({
                      ...d,
                      testimonials: { ...d.testimonials, enabled: checked },
                    }))
                  }
                />
              </div>
              <Field
                label="Título da seção"
                value={draft.testimonials.title}
                onChange={(v) =>
                  updateDraft((d) => ({
                    ...d,
                    testimonials: { ...d.testimonials, title: v },
                  }))
                }
              />
              <div className="space-y-3">
                {draft.testimonials.items.map((t, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 rounded-xl border border-border bg-background/60 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-primary">
                        Cliente #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((d) => {
                            d.testimonials.items = d.testimonials.items.filter(
                              (_, i) => i !== idx,
                            );
                            return d;
                          })
                        }
                        className="text-xs text-muted-foreground hover:text-destructive"
                      >
                        Remover
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Field
                        label="Nome"
                        value={t.name}
                        onChange={(v) =>
                          updateDraft((d) => {
                            d.testimonials.items[idx].name = v;
                            d.testimonials.items[idx].initials = v
                              .split(" ")
                              .map((p) => p[0])
                              .join("")
                              .slice(0, 2)
                              .toUpperCase();
                            return d;
                          })
                        }
                      />
                      <Field
                        label="Produto / Serviço"
                        value={t.model}
                        onChange={(v) =>
                          updateDraft((d) => {
                            d.testimonials.items[idx].model = v;
                            return d;
                          })
                        }
                      />
                      <label className="block text-xs">
                        <span className="font-semibold text-muted-foreground">
                          Estrelas
                        </span>
                        <select
                          value={t.rating}
                          onChange={(e) =>
                            updateDraft((d) => {
                              d.testimonials.items[idx].rating = Number(
                                e.target.value,
                              );
                              return d;
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                        >
                          <option value={5}>5 estrelas</option>
                          <option value={4}>4 estrelas</option>
                        </select>
                      </label>
                    </div>
                    <TextAreaField
                      label="Depoimento"
                      value={t.text}
                      onChange={(v) =>
                        updateDraft((d) => {
                          d.testimonials.items[idx].text = v;
                          return d;
                        })
                      }
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateDraft((d) => {
                      d.testimonials.items.push({
                        name: "Novo Cliente",
                        initials: "NC",
                        model: "Oakley Holbrook",
                        rating: 5,
                        text: "Ótimo atendimento em Ribeirão Preto!",
                      });
                      return d;
                    })
                  }
                  className="rounded-full border border-primary px-4 py-2 text-xs font-bold text-primary"
                >
                  + Adicionar depoimento
                </button>
              </div>
            </>
          )}

          {activeSection === "faqs" && (
            <>
              <div className="flex items-center justify-between">
                <SectionTitle
                  title="Perguntas Frequentes (FAQ)"
                  subtitle="Adicione ou edite dúvidas comuns dos clientes."
                />
                <ToggleSwitch
                  checked={draft.faqs.enabled}
                  onChange={(checked) =>
                    updateDraft((d) => ({
                      ...d,
                      faqs: { ...d.faqs, enabled: checked },
                    }))
                  }
                />
              </div>
              <Field
                label="Título da seção"
                value={draft.faqs.title}
                onChange={(v) =>
                  updateDraft((d) => ({
                    ...d,
                    faqs: { ...d.faqs, title: v },
                  }))
                }
              />
              <div className="space-y-3">
                {draft.faqs.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 rounded-xl border border-border bg-background/60 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-primary">
                        Pergunta #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((d) => {
                            d.faqs.items = d.faqs.items.filter(
                              (_, i) => i !== idx,
                            );
                            return d;
                          })
                        }
                        className="text-xs text-muted-foreground hover:text-destructive"
                      >
                        Remover
                      </button>
                    </div>
                    <Field
                      label="Pergunta"
                      value={item.q}
                      onChange={(v) =>
                        updateDraft((d) => {
                          d.faqs.items[idx].q = v;
                          return d;
                        })
                      }
                    />
                    <TextAreaField
                      label="Resposta"
                      value={item.a}
                      onChange={(v) =>
                        updateDraft((d) => {
                          d.faqs.items[idx].a = v;
                          return d;
                        })
                      }
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateDraft((d) => {
                      d.faqs.items.push({
                        q: "Nova pergunta frequente?",
                        a: "Digite aqui a resposta completa para o cliente.",
                      });
                      return d;
                    })
                  }
                  className="rounded-full border border-primary px-4 py-2 text-xs font-bold text-primary"
                >
                  + Adicionar pergunta
                </button>
              </div>
            </>
          )}

          {activeSection === "business" && (
            <>
              <SectionTitle
                title="Dados da Loja, WhatsApp & Rodapé"
                subtitle="Atualiza o rodapé, botão flutuante do WhatsApp e dados de contato."
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Nome da Loja"
                  value={draft.business.name}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      business: { ...d.business, name: v },
                    }))
                  }
                />
                <Field
                  label="Telefone / WhatsApp exibido"
                  value={draft.business.phone}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      business: {
                        ...d.business,
                        phone: v,
                        phoneRaw: v.replace(/\D/g, ""),
                      },
                    }))
                  }
                />
                <Field
                  label="E-mail oficial"
                  value={draft.business.email}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      business: { ...d.business, email: v },
                    }))
                  }
                />
                <Field
                  label="CNPJ"
                  value={draft.business.cnpj}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      business: { ...d.business, cnpj: v },
                    }))
                  }
                />
                <Field
                  label="Endereço (Rua e Bairro)"
                  value={draft.business.street}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      business: { ...d.business, street: v },
                    }))
                  }
                />
                <Field
                  label="CEP"
                  value={draft.business.postalCode}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      business: { ...d.business, postalCode: v },
                    }))
                  }
                />
                <Field
                  label="Instagram (URL)"
                  value={draft.business.instagram}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      business: { ...d.business, instagram: v },
                    }))
                  }
                />
                <Field
                  label="Facebook (URL)"
                  value={draft.business.facebook}
                  onChange={(v) =>
                    updateDraft((d) => ({
                      ...d,
                      business: { ...d.business, facebook: v },
                    }))
                  }
                />
              </div>
              <TextAreaField
                label="Texto institucional do rodapé"
                value={draft.business.footerTagline}
                onChange={(v) =>
                  updateDraft((d) => ({
                    ...d,
                    business: { ...d.business, footerTagline: v },
                  }))
                }
              />
            </>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="rounded-full bg-gradient-ignition px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow hover:opacity-95"
            >
              {saving ? "Salvando..." : "💾 Salvar Alterações da Seção"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <h3 className="font-display text-2xl font-bold">{title}</h3>
      <p className="text-xs text-muted-foreground">{subtitle}</p>
    </div>
  );
}

function ToggleSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`rounded-full px-3.5 py-1.5 text-xs font-bold uppercase ${
        checked
          ? "bg-emerald-500/20 text-emerald-400"
          : "bg-zinc-500/20 text-zinc-400"
      }`}
    >
      {checked ? "● Visível no site" : "○ Oculto"}
    </button>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block text-xs">
      <span className="font-semibold text-muted-foreground">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
      />
    </label>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block text-xs">
      <span className="font-semibold text-muted-foreground">{label}</span>
      <textarea
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
      />
    </label>
  );
}
