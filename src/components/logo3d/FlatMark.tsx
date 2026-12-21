import { MARK_PIECE_PATHS, MARK_VIEWBOX } from "./markPath";

/**
 * The resting mark as flat SVG, in the finished pearl look of the 3D scene (three pieces, a light edge). It is what the
 * contact section shows before the 3D code has loaded, with reduced motion, without WebGL, with data saving on and
 * after a failure. No `three` here.
 */
export function FlatMark({ className }: { className?: string }) {
  const fills = ["url(#fm-a)", "url(#fm-b)", "url(#fm-c)"];
  return (
    <svg className={className} viewBox={MARK_VIEWBOX} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="fm-a" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9dde3" />
          <stop offset="0.5" stopColor="#6c7078" />
          <stop offset="1" stopColor="#14171b" />
        </linearGradient>
        <linearGradient id="fm-b" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#bdb6c9" />
          <stop offset="1" stopColor="#8c8497" />
        </linearGradient>
        <linearGradient id="fm-c" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7f949a" />
          <stop offset="1" stopColor="#c6d3d6" />
        </linearGradient>
      </defs>
      {MARK_PIECE_PATHS.map((d, i) => (
        <path key={i} d={d} fill={fills[i]} stroke="#e6e9ef" strokeOpacity="0.55" strokeWidth="0.8" />
      ))}
    </svg>
  );
}
