import { MessageCircle } from "lucide-react";
import { useSiteContent } from "@/lib/site-content";

export function WhatsAppFloat() {
  const { content } = useSiteContent();
  const phone = content.business.phoneRaw || "5516993862154";
  const msg = encodeURIComponent(
    "Olá Douglas! Vi o site e quero saber mais.",
  );
  return (
    <a
      href={`https://wa.me/${phone}?text=${msg}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar no WhatsApp"
      style={{
        position: "fixed",
        right: "1.25rem",
        bottom: "1.25rem",
        zIndex: 50,
        width: "60px",
        height: "60px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: "9999px",
        color: "white",
        background:
          "linear-gradient(135deg, oklch(0.65 0.19 145), oklch(0.45 0.16 145))",
        boxShadow:
          "0 10px 30px oklch(0.55 0.18 145 / 0.5), inset 0 1px 0 oklch(1 0 0 / 0.25)",
        border: "1px solid oklch(1 0 0 / 0.15)",
      }}
    >
      <span
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "9999px",
          boxShadow: "0 0 0 0 oklch(0.65 0.19 145 / 0.6)",
          animation: "wa-pulse 2s infinite",
        }}
        aria-hidden="true"
      />
      <span
        style={{
          position: "absolute",
          top: 2,
          right: 2,
          width: 14,
          height: 14,
          borderRadius: "9999px",
          background: "oklch(0.75 0.2 145)",
          border: "2px solid white",
          boxShadow: "0 0 0 0 oklch(0.75 0.2 145 / 0.7)",
          animation: "wa-dot 1.8s infinite",
        }}
        aria-label="Online agora"
      />
      <MessageCircle style={{ width: 28, height: 28, position: "relative" }} aria-hidden="true" />
      <style>{`
        @keyframes wa-pulse {
          0% { box-shadow: 0 0 0 0 oklch(0.65 0.19 145 / 0.55); }
          70% { box-shadow: 0 0 0 18px oklch(0.65 0.19 145 / 0); }
          100% { box-shadow: 0 0 0 0 oklch(0.65 0.19 145 / 0); }
        }
        @keyframes wa-dot {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.25); opacity: 0.85; }
        }
      `}</style>
    </a>
  );
}
