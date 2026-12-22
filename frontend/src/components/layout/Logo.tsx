export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <defs>
        <linearGradient id="aegis-g" x1="4" y1="2" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#39B8FF" />
          <stop offset="1" stopColor="#7C6CFF" />
        </linearGradient>
      </defs>
      <path d="M16 2.5 4.5 6.8v8.2c0 7.1 4.7 12.3 11.5 14.5C22.8 27.3 27.5 22.1 27.5 15V6.8L16 2.5Z" fill="#0D1421" stroke="url(#aegis-g)" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M16 7.5 9.5 10v5.2c0 4.1 2.6 7.2 6.5 8.7 3.9-1.5 6.5-4.6 6.5-8.7V10L16 7.5Z" stroke="url(#aegis-g)" strokeWidth="1.1" strokeOpacity="0.55" strokeLinejoin="round" />
      <path d="m13 15.2 2.2 2.3 4-4.6" stroke="#39B8FF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      {!collapsed && (
        <div className="leading-none">
          <div className="text-[15px] font-semibold tracking-[0.22em] text-fg">AEGIS</div>
          <div className="mt-1 text-[9px] uppercase tracking-[0.16em] text-dim">AI Cyber Defense</div>
        </div>
      )}
    </div>
  );
}
