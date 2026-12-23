/**
 * The liquid edge at the top of a section. While you scroll, it swells, sways and
 * settles, as if the next section is being poured in. The motion is in globals.css.
 */
export const wave = (y: number, h: number) =>
  `M0 ${y}${'q150-H 300 0t300 0'.replace('H', String(h)).repeat(4)}V122H0Z`;

export function Pour() {
  return (
    <div className="pour" aria-hidden="true">
      <div>
        <svg viewBox="0 0 2400 120" preserveAspectRatio="none"><path d={wave(40, 70)} /></svg>
        <svg viewBox="0 0 2400 120" preserveAspectRatio="none"><path d={wave(62, 80)} /></svg>
      </div>
    </div>
  );
}
