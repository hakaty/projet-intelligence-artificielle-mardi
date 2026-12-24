/**
 * Illustration de carrefour vue du ciel, reprise telle quelle de
 * `docs/maquette/html-statique/*.html` (même tracé SVG partout : connexion, vignettes
 * « Récents », caméras, aperçus de traitement).
 */
export function RoadScene({ className, withLane = false }: { className?: string; withLane?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
    >
      <rect width="640" height="360" fill="#070a10" />
      <path d="M272 0H368L640 360H0z" fill="#161c28" />
      <path d="M272 0L0 360M368 0L640 360" stroke="#3a4458" strokeWidth="2" />
      <path d="M304 0L176 360M336 0L464 360" stroke="#566179" strokeWidth="1.5" strokeDasharray="10 14" />
      <path d="M320 0V360" stroke="#c9d1df" strokeWidth="2" strokeDasharray="14 12" opacity="0.55" />
      <rect x="240" y="74" width="38" height="28" rx="5" fill="#2b3447" />
      <rect x="245" y="78" width="28" height="9" rx="3" fill="#3d4860" />
      <rect x="356" y="40" width="50" height="46" rx="5" fill="#2b3447" />
      <rect x="361" y="44" width="40" height="15" rx="3" fill="#3d4860" />
      <rect x="334" y="142" width="72" height="54" rx="5" fill="#2b3447" />
      <rect x="339" y="146" width="62" height="18" rx="3" fill="#3d4860" />
      <rect x="190" y="174" width="56" height="38" rx="5" fill="#2b3447" />
      <rect x="195" y="178" width="46" height="12" rx="3" fill="#3d4860" />
      <rect x="350" y="236" width="24" height="40" rx="5" fill="#2b3447" />
      <rect x="355" y="240" width="14" height="13" rx="3" fill="#3d4860" />
      <rect x="448" y="202" width="56" height="38" rx="5" fill="#2b3447" />
      <rect x="453" y="206" width="46" height="12" rx="3" fill="#3d4860" />
      <rect x="114" y="262" width="62" height="44" rx="5" fill="#2b3447" />
      <rect x="119" y="266" width="52" height="14" rx="3" fill="#3d4860" />
      {withLane && <path d="M70 214H570" stroke="#ffc531" strokeWidth="4" strokeLinecap="round" />}
    </svg>
  )
}
