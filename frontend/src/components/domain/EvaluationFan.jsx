import { useEffect, useId, useRef, useState } from "react";
import { criterionLabel } from "../../lib/format";

const FEATHER = "M0 0 Q-19 -63 0 -112 Q19 -63 0 0Z";

export function EvaluationFan({ entries, total, chartId, onChoose }) {
  const id = useId();
  const frame = useRef(null);
  const sample = useRef(null);
  const [selected, select] = useState(null);

  function clearPointer() {
    cancelAnimationFrame(frame.current);
    frame.current = null;
    sample.current = null;
  }

  useEffect(() => clearPointer, []);

  function trackPointer(event) {
    if (event.pointerType === "touch" || !matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    const link = event.currentTarget;
    if (link.dataset.selected === "true") return;
    sample.current = { link, x: event.clientX, y: event.clientY };
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const { link, x, y } = sample.current;
      const axis = link.querySelector(".feather-axis").getScreenCTM();
      if (!axis) return;
      // In local coordinates the vein runs from y=0 at the base to y=-112 at the tip.
      const point = new DOMPoint(x, y).matrixTransform(axis.inverse());
      link.style.setProperty("--hl", String(Math.min(1, Math.max(0, -point.y / 112))));
    });
  }

  return (
    <svg className="evaluation-fan" viewBox="0 0 280 156" aria-label="Evaluation scores. Select a feather to read its scoring reason.">
      <defs>
        <clipPath id={`${id}-clip`}><path d={FEATHER} /></clipPath>
        <radialGradient id={`${id}-satin`}>
          <stop stopColor="var(--surface)" stopOpacity=".35" />
          <stop offset="1" stopColor="var(--surface)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform="translate(140 120)">
        {entries.map(([key, score], index) => {
          const angle = entries.length === 1 ? 0 : -70 + 140 * index / (entries.length - 1);
          const fraction = Math.max(0, Math.min(1, Number(score) / 10));
          const name = criterionLabel(key);
          return (
            <a key={key} href={onChoose ? `#${chartId}` : `#${chartId}-${key}`}
              className="satin-feather" data-selected={selected === key}
              onPointerMove={trackPointer} onPointerLeave={clearPointer}
              onClick={event => {
                clearPointer();
                select(key);
                if (onChoose) {
                  event.preventDefault();
                  onChoose(key);
                }
              }} aria-label={`${name}, ${score} out of 10. Read scoring reason.`}>
              <title>{name} · {score} / 10</title>
              <g className="feather-axis" transform={`rotate(${angle})`}>
                <path d={FEATHER} fill="var(--surface-muted)" stroke="var(--border)" />
                <g transform={`scale(1 ${fraction})`}>
                  <path d={FEATHER} fill={["var(--ai-bg)", "var(--premium)", "var(--accent)"][index % 3]} stroke="var(--ink)" />
                  <path d="M0 -4V-104" fill="none" stroke="var(--ink)" opacity=".45" />
                </g>
                <g clipPath={`url(#${id}-clip)`} pointerEvents="none" aria-hidden="true">
                  <ellipse className="feather-satin" cx="0" cy="0" rx="5" ry="18" fill={`url(#${id}-satin)`} />
                </g>
              </g>
            </a>
          );
        })}
        <g pointerEvents="none">
          <circle r="26" fill="var(--navy)" />
          <text textAnchor="middle" y="2" fill="var(--surface)" fontSize="20" fontWeight="600">{Math.round(total)}</text>
          <text textAnchor="middle" y="16" fill="var(--premium)" fontSize="10">/ 100</text>
        </g>
      </g>
    </svg>
  );
}
