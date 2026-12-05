import { useSiteContent } from "@/lib/site-content";

const ICONS = [
  <svg key="star" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" />
  </svg>,
  <svg key="shield" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2l8 4v6c0 5-3.5 9-8 10-4.5-1-8-5-8-10V6l8-4z" />
    <path d="M9 12l2 2 4-4" />
  </svg>,
  <svg key="lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" />
    <path d="M7 11V7a5 5 0 0110 0v4" />
  </svg>,
  <svg key="truck" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 7h11v10H3zM14 10h4l3 3v4h-7z" />
    <circle cx="7" cy="18" r="2" />
    <circle cx="17" cy="18" r="2" />
  </svg>,
];

export function TrustBar() {
  const { content } = useSiteContent();
  if (!content.trustBar.enabled || content.trustBar.items.length === 0) return null;

  return (
    <section className="border-y border-border bg-card">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-4 px-4 py-6 md:grid-cols-4 md:px-8 md:py-7">
        {content.trustBar.items.map((item, idx) => (
          <div key={`${item.title}-${idx}`} className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary [&_svg]:h-5 [&_svg]:w-5">
              {ICONS[idx % ICONS.length]}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-foreground md:text-sm">
                {item.title}
              </p>
              <p className="truncate text-[11px] text-muted-foreground md:text-xs">
                {item.desc}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
