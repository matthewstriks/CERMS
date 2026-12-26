import { memo } from 'react'
import BrandLogo from './BrandLogo'

// Two ribbons cross behind the emblem. Keep the paths static and move only the layers.
const Ribbons = memo(function Ribbons() {
  return (
    <svg
      className="startup-waves"
      viewBox="0 0 1440 600"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="startup-silk">
          <stop stopColor="#55dc9c" stopOpacity=".18" />
          <stop offset=".18" stopColor="#bafddd" stopOpacity=".7" />
          <stop offset=".42" stopColor="#4ccba0" stopOpacity="0" />
          <stop offset=".58" stopColor="#4ccba0" stopOpacity="0" />
          <stop offset=".82" stopColor="#c6f7ab" stopOpacity=".65" />
          <stop offset="1" stopColor="#5ad093" stopOpacity=".2" />
        </linearGradient>
      </defs>
      {[0, 1].map((layer) => (
        <g key={layer} fill="none" stroke="url(#startup-silk)" strokeWidth=".85">
          {Array.from({ length: 32 }, (_, i) => (
            <path
              key={i}
              d={`M-30 ${120 + i * 9}
              C260 ${560 - 12 * i} 380 ${55 + 7 * i} 720 300
              S1190 ${-18 + i * 20} 1470 ${450 - i * 9}`}
            />
          ))}
        </g>
      ))}
    </svg>
  )
})

export default function StartupScreen({ status }: { status: string }) {
  return (
    <div className="startup" role="status" aria-atomic="true">
      <Ribbons />
      <div className="startup-mark" aria-hidden="true">
        <div className="startup-orbit" />
        <BrandLogo className="startup-logo" />
      </div>
      <strong className="startup-name">
        CERMS <span>5</span>
      </strong>
      <div className="startup-caption">Club management</div>
      <div className="startup-track" aria-hidden="true" />
      <div className="startup-status">{status}…</div>
    </div>
  )
}
