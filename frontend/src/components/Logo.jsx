export function Logo({ size = 40, showText = true, className = "" }) {
  return (
    <div className={`flex items-center gap-3 ${className}`} data-testid="idgraph-logo">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="4" width="26" height="26" rx="4" fill="#00BFFF" fillOpacity="0.9" />
        <rect x="14" y="12" width="26" height="26" rx="4" fill="#E00073" fillOpacity="0.85" style={{ mixBlendMode: "multiply" }} />
        <rect x="9" y="19" width="26" height="26" rx="4" fill="#FFC107" fillOpacity="0.85" style={{ mixBlendMode: "multiply" }} />
        <rect x="17" y="17" width="14" height="14" rx="2" fill="#18181B" />
      </svg>
      {showText && (
        <div className="leading-none">
          <div className="font-bold text-xl tracking-tighter text-zinc-950" style={{ fontFamily: "Outfit, sans-serif" }}>
            ID<span className="text-[#E00073]">Graph</span>
          </div>
          <div className="text-[10px] uppercase tracking-[0.25em] text-zinc-500 mt-0.5">
            Gestão Gráfica
          </div>
        </div>
      )}
    </div>
  );
}
