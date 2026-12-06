type Props = {
  name: string;
  categorySlug: string;
  imageUrl?: string | null;
  size?: "card" | "hero" | "thumb";
};

const palettes: Record<string, { bg: string; accent: string; badge: string }> = {
  electronics: { bg: "from-amber-100 via-orange-50 to-stone-100", accent: "#c2410c", badge: "TECH" },
  fashion: { bg: "from-rose-100 via-amber-50 to-stone-100", accent: "#9a3412", badge: "APPAREL" },
  "home-kitchen": { bg: "from-emerald-100/70 via-amber-50 to-stone-100", accent: "#15803d", badge: "HOME" },
  books: { bg: "from-amber-100 via-yellow-50 to-stone-100", accent: "#a16207", badge: "EDITION" },
  "sports-fitness": { bg: "from-orange-100 via-stone-100 to-emerald-50", accent: "#c2410c", badge: "ACTIVE" },
};

function CategoryMotif({ slug, color }: { slug: string; color: string }) {
  switch (slug) {
    case "electronics":
      return (
        <svg viewBox="0 0 120 120" className="h-24 w-24 opacity-85" fill="none" aria-hidden="true">
          <circle cx="60" cy="60" r="38" stroke={color} strokeWidth="3.5" strokeDasharray="6 6" />
          <path d="M36 68V54a24 24 0 0 1 48 0v14" stroke={color} strokeWidth="5" strokeLinecap="round" />
          <rect x="30" y="62" width="12" height="20" rx="6" fill={color} />
          <rect x="78" y="62" width="12" height="20" rx="6" fill={color} />
        </svg>
      );
    case "fashion":
      return (
        <svg viewBox="0 0 120 120" className="h-24 w-24 opacity-85" fill="none" aria-hidden="true">
          <path
            d="M44 30 60 40 76 30l18 14-10 16-10-6v38H46V54l-10 6-10-16 18-14Z"
            stroke={color}
            strokeWidth="4.5"
            strokeLinejoin="round"
            fill={color}
            fillOpacity="0.12"
          />
        </svg>
      );
    case "home-kitchen":
      return (
        <svg viewBox="0 0 120 120" className="h-24 w-24 opacity-85" fill="none" aria-hidden="true">
          <path
            d="M34 52h44v22a22 22 0 0 1-44 0V52Z"
            stroke={color}
            strokeWidth="4.5"
            fill={color}
            fillOpacity="0.12"
          />
          <path d="M78 56h8a8 8 0 0 1 0 16h-8" stroke={color} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M46 38c0-5 4-5 4-10M60 38c0-5 4-5 4-10" stroke={color} strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case "books":
      return (
        <svg viewBox="0 0 120 120" className="h-24 w-24 opacity-85" fill="none" aria-hidden="true">
          <rect x="34" y="26" width="52" height="68" rx="6" stroke={color} strokeWidth="4.5" fill={color} fillOpacity="0.12" />
          <path d="M44 26v68M52 44h24M52 56h18" stroke={color} strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 120" className="h-24 w-24 opacity-85" fill="none" aria-hidden="true">
          <path d="M26 60h68" stroke={color} strokeWidth="6" strokeLinecap="round" />
          <rect x="32" y="42" width="10" height="36" rx="4" fill={color} />
          <rect x="78" y="42" width="10" height="36" rx="4" fill={color} />
          <rect x="22" y="48" width="8" height="24" rx="3" fill={color} opacity="0.65" />
          <rect x="90" y="48" width="8" height="24" rx="3" fill={color} opacity="0.65" />
        </svg>
      );
  }
}

export function ProductArtwork({ name, categorySlug, imageUrl, size = "card" }: Props) {
  const palette = palettes[categorySlug] ?? {
    bg: "from-amber-100 via-stone-50 to-stone-100",
    accent: "#c2410c",
    badge: "CURATED",
  };

  const heights = {
    thumb: "h-16 w-16 rounded-lg",
    card: "aspect-[4/3] w-full rounded-xl",
    hero: "aspect-[4/3] w-full rounded-2xl",
  }[size];

  if (imageUrl) {
    return (
      <div className={`relative overflow-hidden border border-line/70 bg-paper ${heights}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl} alt={name} className="h-full w-full object-cover" loading="lazy" />
      </div>
    );
  }

  if (size === "thumb") {
    const initials = name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("");
    return (
      <div
        aria-hidden="true"
        className={`grid shrink-0 place-items-center border border-line/80 bg-gradient-to-br ${palette.bg} font-display text-sm font-bold text-ink ${heights}`}
      >
        {initials}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`relative flex flex-col items-center justify-center overflow-hidden border border-line/70 bg-gradient-to-br ${palette.bg} p-4 ${heights}`}
    >
      <span className="absolute left-3 top-3 rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-bold tracking-widest text-muted backdrop-blur">
        {palette.badge}
      </span>
      <div className={size === "hero" ? "scale-125" : ""}>
        <CategoryMotif slug={categorySlug} color={palette.accent} />
      </div>
    </div>
  );
}
