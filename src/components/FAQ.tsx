import { useState } from "react";
import { useSiteContent } from "@/lib/site-content";

export function FAQ() {
  const { content } = useSiteContent();
  const [open, setOpen] = useState<number | null>(0);

  if (!content.faqs.enabled || content.faqs.items.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-16 md:px-8">
      <div className="mb-8 text-center">
        <p className="text-xs uppercase tracking-widest text-primary">
          {content.faqs.kicker}
        </p>
        <h2 className="mt-1 font-display text-3xl font-bold md:text-4xl">
          {content.faqs.title}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">{content.faqs.subtitle}</p>
      </div>

      <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {content.faqs.items.map((item, i) => {
          const isOpen = open === i;
          return (
            <div key={`${item.q}-${i}`}>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : i)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-background/50"
              >
                <span className="font-display text-base font-semibold text-foreground md:text-lg">
                  {item.q}
                </span>
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-primary transition-transform ${
                    isOpen ? "rotate-45" : ""
                  }`}
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </span>
              </button>
              {isOpen && (
                <div className="px-5 pb-5 text-sm leading-7 text-muted-foreground">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
