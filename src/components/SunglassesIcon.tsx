export function SunglassesIcon({
  color1 = "#0a0a0a",
  color2 = "#0a0a0a",
  className = "",
}: {
  color1?: string;
  color2?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 220 100"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`lens-${color1.replace("#", "")}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={color1} stopOpacity="0.95" />
          <stop offset="100%" stopColor={color2} stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id="shine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Left lens */}
      <path
        d="M15 45 Q12 25 50 25 Q92 25 100 50 Q95 70 60 70 Q22 70 15 45z"
        fill={`url(#lens-${color1.replace("#", "")})`}
        stroke="#1a1a1a"
        strokeWidth="2.5"
      />
      <path
        d="M22 40 Q30 30 50 30 Q75 32 80 42"
        stroke="url(#shine)"
        strokeWidth="3"
        fill="none"
      />
      {/* Bridge */}
      <path d="M100 45 Q110 38 120 45" stroke="#1a1a1a" strokeWidth="4" fill="none" />
      {/* Right lens */}
      <path
        d="M120 45 Q128 20 170 25 Q208 25 205 45 Q198 70 160 70 Q125 70 120 45z"
        fill={`url(#lens-${color1.replace("#", "")})`}
        stroke="#1a1a1a"
        strokeWidth="2.5"
      />
      <path
        d="M128 40 Q140 30 160 30 Q185 32 195 42"
        stroke="url(#shine)"
        strokeWidth="3"
        fill="none"
      />
    </svg>
  );
}
