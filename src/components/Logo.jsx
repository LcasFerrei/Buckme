import { useId } from 'react'

/** O "b" do Buckme: haste + bojo em anel, com linhas de velocidade soltas à esquerda. */
export function LogoMark({ size = 34 }) {
  // id único: há duas logos na página (menu lateral e topo do celular)
  const g = 'bm' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  return (
    <svg className="logo-mark" width={size * 32 / 34} height={size} viewBox="0 0 32 34" aria-hidden="true">
      <defs>
        <linearGradient id={g} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="32" y2="34">
          <stop offset="0" stopColor="#d4b5ff" />
          <stop offset=".55" stopColor="#9b52ff" />
          <stop offset="1" stopColor="#7a2cf0" />
        </linearGradient>
      </defs>
      <g transform="skewX(-8) translate(4 0)">
        <rect x="10" y="2" width="6" height="29" rx="3" fill={`url(#${g})`} />
        <circle cx="20.5" cy="22" r="7.5" fill="none" stroke={`url(#${g})`} strokeWidth="6" />
        <g stroke={`url(#${g})`} strokeWidth="3.4" strokeLinecap="round">
          <path d="M1.5 9H7" /><path d="M3.5 15H7" /><path d="M0 21H7" />
        </g>
      </g>
    </svg>
  )
}

/** Logo completa: o "b" desenhado + "uckme". */
export default function Logo({ className = '' }) {
  return <div className={'logo ' + className} aria-label="Buckme"><LogoMark /><span>uckme</span></div>
}
