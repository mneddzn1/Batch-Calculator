'use client';

import { useState } from 'react';
import { useI18n } from './I18n';

type Fact = { label: string; value: string };

const ROWS = [48, 132, 216];
const ICONS = [
  // Lemon slice
  <g key="lemon"><circle r="12" fill="#E3B93C" /><circle r="8.5" fill="#F6E7AE" /><path d="M0-8.5V8.5M-7.4-4.2 7.4 4.2M-7.4 4.2 7.4-4.2" stroke="#E3B93C" strokeWidth="1.6" /></g>,
  // Sugar cube
  <g key="sugar" stroke="var(--ink)" strokeWidth="1.3" strokeLinejoin="round"><path d="M0-12 11-6 0 0-11-6Z" fill="#fff" /><path d="M-11-6 0 0V12L-11 6Z" fill="#F4EFE5" /><path d="M11-6 0 0V12L11 6Z" fill="#D9D2C3" /></g>,
  // Price tag
  <g key="price"><path d="M-12-9H4L13 0 4 9H-12Z" fill="var(--accent)" /><circle cx="6" r="2" fill="var(--ground)" /></g>,
];

// A sports bottle: wide shoulders, a narrow grip in the middle, a round base.
const BOTTLE = 'M193 92H247Q249 101 258 106Q270 113 270 130V176C270 190 259 194 259 208C259 222 270 226 270 240V298Q270 318 250 318H190Q170 318 170 298V240C170 226 181 222 181 208C181 194 170 190 170 176V130Q170 113 182 106Q191 101 193 92Z';

/** The hero animation: ingredients and a price go in, cost and profit come out. */
export function HeroDemo({ inputs, results }: { inputs: Fact[]; results: Fact[] }) {
  const { t, lang } = useI18n();
  const [paused, setPaused] = useState(false);
  const rtl = lang === 'ar';
  /** Mirrors a box of width w, so the story runs right to left in Arabic. */
  const x = (left: number, w: number) => (rtl ? 440 - left - w : left);
  const point = (n: number) => (rtl ? 440 - n : n);
  const list = (facts: Fact[]) => facts.map((f) => `${f.label} ${f.value}`).join(t.hero.join);
  return (
    <div className={`hero-demo${paused ? ' paused' : ''}`}>
      <svg viewBox="0 0 440 372" role="img" aria-label={t.hero.example(list(inputs), list(results))}>
        <defs><clipPath id="bottle-shape"><path d={BOTTLE} /></clipPath></defs>

        <g fill="none" stroke="var(--drink)" strokeWidth="1.4" strokeDasharray="3 6">
          {ROWS.map((y) => <path key={y} className="hd-in" d={`M${point(128)} ${y}C${point(158)} ${y} ${point(150)} 62 ${point(196)} 66`} />)}
          {ROWS.map((y) => <path key={y} className="hd-out" d={`M${point(270)} 250C${point(296)} 250 ${point(286)} ${y} ${point(312)} ${y}`} />)}
        </g>

        {inputs.map((item, i) => (
          <g key={item.label} transform={`translate(${x(0, 128)} ${ROWS[i] - 31})`} className="hd-card">
            <rect x=".7" y=".7" width="127" height="62" rx="6" />
            <g transform={`translate(${rtl ? 104 : 24} 31)`}>{ICONS[i]}</g>
            <text x={rtl ? 82 : 46} y="26" className="hd-label">{item.label}</text>
            <text x={rtl ? 82 : 46} y="47" className="hd-value">{item.value}</text>
          </g>
        ))}

        <g clipPath="url(#bottle-shape)">
          <rect x="160" y="88" width="120" height="234" fill="var(--ground)" />
          <g className="hd-liquid">
            <path className="hd-wave" d="M116 122q11-7 22 0t22 0 22 0 22 0 22 0 22 0 22 0 22 0V330H116Z" fill="var(--drink)" />
          </g>
          <g fill="var(--ground)" className="hd-bubbles"><circle cx="194" cy="296" r="3" /><circle cx="222" cy="302" r="2.2" /><circle cx="246" cy="292" r="2.8" /></g>
          {/* Light on the plastic, and the grip lines */}
          <path d="M180 124V174M180 244V296" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".35" />
          <path d="M184 201Q220 209 256 201M184 213Q220 221 256 213" fill="none" stroke="var(--ink)" strokeWidth="1.6" opacity=".45" />
          {/* A slanted label */}
          <path d="M160 148 280 126V168L160 190Z" fill="var(--ground)" />
          <path d="M160 194 280 172" stroke="var(--accent)" strokeWidth="4" />
          <path d="M160 270 280 248M160 284 280 262" stroke="var(--ground)" strokeWidth="5" opacity=".9" />
        </g>
        <path d={BOTTLE} fill="none" stroke="var(--ink)" strokeWidth="2.4" strokeLinejoin="round" />
        <text x="220" y="0" textAnchor="middle" className="hd-brand" transform="translate(0 168) skewY(-10.4) translate(0 40)" direction="ltr">B<tspan fill="var(--accent)">.</tspan></text>

        {/* The cap waits to the side while the bottle fills, then snaps on */}
        <g className="hd-cap" strokeLinejoin="round">
          <path d="M211 52V44Q211 38 217 38H223Q229 38 229 44V52Z" fill="var(--ground)" stroke="var(--ink)" strokeWidth="2.2" />
          <path d="M204 64V56Q204 51 209 51H231Q236 51 236 56V64Z" fill="var(--accent)" stroke="var(--ink)" strokeWidth="2.2" />
          <path d="M188 92V72Q188 63 197 63H243Q252 63 252 72V92Z" fill="var(--accent)" stroke="var(--ink)" strokeWidth="2.4" />
          <path d="M199 70V86M209.500 70V86M220 70V86M230.500 70V86M241 70V86" stroke="var(--ground)" strokeWidth="2" strokeLinecap="round" opacity=".55" />
        </g>

        {ICONS.map((icon, i) => (
          <g key={i} transform={`translate(${point(24)} ${ROWS[i]})`}>
            <g className={`hd-fly hd-fly-${i}`}>{icon}</g>
          </g>
        ))}

        {results.map((item, i) => (
          <g key={item.label} transform={`translate(${x(312, 128)} ${ROWS[i] - 31})`}>
            <g className={`hd-result hd-result-${i}`}>
              <rect x=".7" y=".7" width="126" height="62" rx="6" className={i === 1 ? 'hi' : ''} />
              <text x={rtl ? 116 : 12} y="24" className={`hd-label${i === 1 ? ' hi' : ''}`}>{item.label}</text>
              <text x={rtl ? 116 : 12} y="49" className={`hd-number${i === 1 ? ' hi' : ''}`}>{item.value}</text>
            </g>
          </g>
        ))}

        <g transform={`translate(${point(376)} 306)`}>
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i} className={`hd-coin hd-coin-${i}`}>
              <g transform={`translate(${[0, 2, -1, 1, 0][i]} ${-i * 7})`} stroke="var(--ink)" strokeWidth="1.2">
                <path d="M-22 0V6A22 7 0 0 0 22 6V0" fill="#C99A2B" /><ellipse rx="22" ry="7" fill="#E9C65B" />
              </g>
            </g>
          ))}
        </g>

        <g textAnchor="middle" className="hd-steps">
          {t.hero.steps.map((s, i) => <text key={s} x={point([64, 220, 376][i])} y="350" className={`hd-step-${i}`}>{s}</text>)}
        </g>
        <path d="M0 364H440" stroke="var(--hairline)" />
        <path d={rtl ? 'M440 364H0' : 'M0 364H440'} stroke="var(--drink)" strokeWidth="2" className="hd-progress" />
      </svg>
      <button type="button" className="link hd-pause" onClick={() => setPaused(!paused)}>{paused ? t.hero.play : t.hero.pause}</button>
    </div>
  );
}
