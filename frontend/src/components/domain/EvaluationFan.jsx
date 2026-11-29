import { criterionLabel } from "../../lib/format";

export function EvaluationFan({ entries, total, chartId, onChoose }) {
  return (
    <svg className="evaluation-fan" viewBox="0 0 280 156" aria-label="Evaluation scores. Select a feather to read its scoring reason.">
      <g transform="translate(140 120)">
        {entries.map(([key, score], index) => {
          const angle = entries.length === 1 ? 0 : -70 + 140 * index / (entries.length - 1);
          const fraction = Math.max(0, Math.min(1, Number(score) / 10));
          const name = criterionLabel(key);
          const feather = "M0 0 Q-19 -63 0 -112 Q19 -63 0 0Z";
          return (
            <a key={key} href={onChoose ? `#${chartId}` : `#${chartId}-${key}`}
              onClick={onChoose ? event => { event.preventDefault(); onChoose(key); } : undefined} aria-label={`${name}, ${score} out of 10. Read scoring reason.`}>
              <title>{name} · {score} / 10</title>
              <g transform={`rotate(${angle})`}>
                <path d={feather} fill="var(--surface-muted)" stroke="var(--border)" />
                <g transform={`scale(1 ${fraction})`}>
                  <path d={feather} fill={["var(--ai-bg)", "var(--premium)", "var(--accent)"][index % 3]} stroke="var(--ink)" />
                  <path d="M0 -4V-104" fill="none" stroke="var(--ink)" opacity=".45" />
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
