'use client';

import { useState } from 'react';

type Props = {
  inputs: { label: string; value: string }[];
  results: { label: string; value: string }[];
};

const ROWS = [48, 132, 216];
const ICONS = [
  // Lemon slice
  <g key="lemon"><circle r="12" fill="#E3B93C" /><circle r="8.5" fill="#F6E7AE" /><path d="M0-8.5V8.5M-7.4-4.2 7.4 4.2M-7.4 4.2 7.4-4.2" stroke="#E3B93C" strokeWidth="1.6" /></g>,
  // Sugar cube
  <g key="sugar" stroke="var(--ink)" strokeWidth="1.3" strokeLinejoin="round"><path d="M0-12 11-6 0 0-11-6Z" fill="#fff" /><path d="M-11-6 0 0V12L-11 6Z" fill="#F4EFE5" /><path d="M11-6 0 0V12L11 6Z" fill="#D9D2C3" /></g>,
  // Price tag
  <g key="price"><path d="M-12-9H4L13 0 4 9H-12Z" fill="var(--accent)" /><circle cx="6" r="2" fill="var(--ground)" /></g>,
];

/** The hero animation: ingredients and a price go in, cost and profit come out. */
export function HeroDemo({ inputs, results }: Props) {
  const [paused, setPaused] = useState(false);
  const text = `Example: ${inputs.map((i) => `${i.label} ${i.value}`).join(', ')} gives ${results.map((r) => `${r.label} ${r.value}`).join(', ')}.`;
  return (
    <div className={`hero-demo${paused ? ' paused' : ''}`}>
      <svg viewBox="0 0 440 372" role="img" aria-label={text}>
        <defs>
          <clipPath id="bottle-shape"><path d="M206 60H234V92C234 110 264 114 264 140V304Q264 316 252 316H188Q176 316 176 304V140C176 114 206 110 206 92Z" /></clipPath>
        </defs>

        <g className="hd-lines" fill="none" stroke="var(--accent)" strokeWidth="1.4" strokeDasharray="3 6">
          {ROWS.map((y) => <path key={y} className="hd-in" d={`M128 ${y}C160 ${y} 150 34 214 36`} />)}
          {ROWS.map((y) => <path key={y} className="hd-out" d={`M264 226C292 226 284 ${y} 312 ${y}`} />)}
        </g>

        {inputs.map((item, i) => (
          <g key={item.label} transform={`translate(0 ${ROWS[i] - 31})`} className={`hd-card hd-card-${i}`}>
            <rect x=".7" y=".7" width="127" height="62" />
            <g transform="translate(24 31)">{ICONS[i]}</g>
            <text x="46" y="26" className="hd-label">{item.label}</text>
            <text x="46" y="47" className="hd-value">{item.value}</text>
          </g>
        ))}

        <g clipPath="url(#bottle-shape)">
          <rect x="170" y="50" width="100" height="270" fill="var(--ground)" />
          <g className="hd-liquid">
            <path className="hd-wave" d="M130 126q11-7 22 0t22 0 22 0 22 0 22 0 22 0 22 0 22 0V330H130Z" fill="var(--accent)" />
          </g>
          <g fill="var(--ground)" className="hd-bubbles"><circle cx="196" cy="296" r="3" /><circle cx="222" cy="300" r="2.2" /><circle cx="244" cy="292" r="2.8" /></g>
        </g>
        <path d="M206 60H234V92C234 110 264 114 264 140V304Q264 316 252 316H188Q176 316 176 304V140C176 114 206 110 206 92Z" fill="none" stroke="var(--ink)" strokeWidth="2" />
        <path d="M202 60H238" stroke="var(--ink)" strokeWidth="4" />
        <rect x="177" y="186" width="86" height="58" fill="var(--ground)" stroke="var(--ink)" strokeWidth="1.2" />
        <text x="220" y="225" textAnchor="middle" className="hd-brand">B<tspan fill="var(--accent)">.</tspan></text>

        {ICONS.map((icon, i) => (
          <g key={i} transform={`translate(24 ${ROWS[i]})`}>
            <g className={`hd-fly hd-fly-${i}`}>{icon}</g>
          </g>
        ))}

        {results.map((item, i) => (
          <g key={item.label} transform={`translate(312 ${ROWS[i] - 31})`}>
            <g className={`hd-result hd-result-${i}`}>
              <rect x=".7" y=".7" width="126" height="62" className={i === 1 ? 'hi' : ''} />
              <text x="12" y="24" className={`hd-label${i === 1 ? ' hi' : ''}`}>{item.label}</text>
              <text x="12" y="49" className={`hd-number${i === 1 ? ' hi' : ''}`}>{item.value}</text>
            </g>
          </g>
        ))}

        <g transform="translate(376 306)">
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i} className={`hd-coin hd-coin-${i}`}>
              <g transform={`translate(${[0, 2, -1, 1, 0][i]} ${-i * 7})`} stroke="var(--ink)" strokeWidth="1.2">
                <path d="M-22 0V6A22 7 0 0 0 22 6V0" fill="#C99A2B" /><ellipse rx="22" ry="7" fill="#E9C65B" />
              </g>
            </g>
          ))}
        </g>

        <g textAnchor="middle" className="hd-steps">
          <text x="64" y="350" className="hd-step-0">1 You type</text>
          <text x="220" y="350" className="hd-step-1">2 It works</text>
          <text x="376" y="350" className="hd-step-2">3 You earn</text>
        </g>
        <path d="M0 364H440" stroke="var(--hairline)" />
        <path d="M0 364H440" stroke="var(--accent)" strokeWidth="2" className="hd-progress" />
      </svg>
      <button type="button" className="link hd-pause" onClick={() => setPaused(!paused)}>
        {paused ? 'Play animation' : 'Pause animation'}
      </button>
    </div>
  );
}
