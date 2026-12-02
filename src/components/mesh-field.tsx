/**
 * Decorative Bluetooth mesh. The moving dot is a signed transfer
 * looking for a phone that has a signal.
 */
export function MeshField() {
  return (
    <div className="relative aspect-[5/4] w-full overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#0c0916] shadow-[0_0_80px_-24px_rgba(153,69,255,0.55)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(153,69,255,0.28),transparent_42%),radial-gradient(circle_at_80%_70%,rgba(20,241,149,0.16),transparent_40%)]" />
      <div className="absolute top-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-3 py-1 text-[11px] tracking-wide text-muted-foreground backdrop-blur-sm">
        <span className="size-1.5 rounded-full bg-solana-purple" />
        Bluetooth mesh
      </div>
      <svg
        viewBox="0 0 640 520"
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="Phones passing a signed transfer across a mesh until one of them is online"
      >
        <g
          fill="none"
          stroke="url(#mesh-stroke)"
          strokeWidth="1.5"
          strokeLinecap="round"
          className="mesh-wire"
        >
          <line x1="100" y1="286" x2="210" y2="156" />
          <line x1="100" y1="286" x2="230" y2="376" />
          <line x1="210" y1="156" x2="340" y2="86" />
          <line x1="210" y1="156" x2="370" y2="236" />
          <line x1="230" y1="376" x2="370" y2="236" />
          <line x1="340" y1="86" x2="490" y2="146" />
          <line x1="370" y1="236" x2="490" y2="146" />
          <line x1="370" y1="236" x2="510" y2="326" />
          <line x1="230" y1="376" x2="510" y2="326" />
        </g>
        <g fill="#1a1530" stroke="#9945ff" strokeWidth="1.5">
          <circle cx="210" cy="156" r="7" />
          <circle cx="230" cy="376" r="6" />
          <circle cx="340" cy="86" r="6" />
          <circle cx="370" cy="236" r="8" />
          <circle cx="510" cy="326" r="6" />
        </g>
        <circle cx="100" cy="286" r="22" fill="#9945ff" opacity="0.18" />
        <circle cx="100" cy="286" r="8" fill="#9945ff" />
        <circle className="mesh-online-ring" cx="490" cy="146" r="26" fill="#14f195" opacity="0.16" />
        <circle cx="490" cy="146" r="8" fill="#14f195" />
        <circle r="5" fill="#14f195" className="is-motion">
          <animateMotion
            dur="6.5s"
            repeatCount="indefinite"
            path="M100 286 L210 156 L370 236 L490 146"
          />
        </circle>
        <circle cx="370" cy="236" r="5" fill="#14f195" className="is-still" />
        <text x="100" y="324" textAnchor="middle" fill="#c4bdd6" fontSize="13" fontFamily="ui-sans-serif, system-ui, sans-serif">
          You
        </text>
        <text x="490" y="184" textAnchor="middle" fill="#14f195" fontSize="13" fontFamily="ui-sans-serif, system-ui, sans-serif">
          Online
        </text>
        <defs>
          <linearGradient id="mesh-stroke" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#9945ff" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#14f195" stopOpacity="0.85" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/60 px-3 py-2.5 backdrop-blur-md sm:inset-x-4 sm:bottom-4 sm:px-4">
        <div>
          <p className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
            Signed transfer
          </p>
          <p className="text-sm font-medium">USDC, unseen until it settles</p>
        </div>
        <p className="text-xs font-medium text-solana-green">Offline</p>
      </div>
    </div>
  );
}
