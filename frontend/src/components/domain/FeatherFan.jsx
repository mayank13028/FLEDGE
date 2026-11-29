import { useEffect, useId, useState } from "react";

const rubric = [
  ["traction", "Traction", -72, "ai-bg", [93, 230]],
  ["team", "Team", -48, "premium", [107, 155]],
  ["market", "Market", -24, "accent", [170, 88]],
  ["funding_history", "Funding history", 0, "ai-bg", [278, 65]],
  ["future_planning", "Future planning", 24, "premium", [398, 88]],
  ["product", "Product", 48, "accent", [448, 155]],
  ["ask_realism", "Ask realism", 72, "ai-bg", [471, 230]],
];

function Score({ total }) {
  const [value, setValue] = useState(total);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame;
    function update() {
      cancelAnimationFrame(frame);
      if (motion.matches) { setValue(total); return; }
      setValue(0);
      const start = performance.now();
      function tick(now) {
        const progress = Math.min(1, (now - start) / 950);
        setValue(progress === 1 ? total : Math.round(total * (1 - (1 - progress) ** 3)));
        if (progress < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }
    update();
    motion.addEventListener("change", update);
    return () => { cancelAnimationFrame(frame); motion.removeEventListener("change", update); };
  }, [total]);
  return value;
}

export function FeatherFan({ spotlight }) {
  const [selected, select] = useState(null);
  const caption = useId();
  const hasSpotlight = Boolean(spotlight);
  const criteria = rubric.map(([key, name, angle, color, label]) => ({
    key, name, angle, color, label, score: spotlight?.criteria_scores[key],
  }));
  const strongest = hasSpotlight ? criteria.reduce((best, item) => item.score > best.score ? item : best) : null;
  const active = criteria[selected];
  return (
    <figure className="fan hero-fan">
      <figcaption className="fan-heading"><strong className="min-w-0 wrap-anywhere">{spotlight?.company_name || "The FLEDGE rubric"}</strong><span>{hasSpotlight ? "Startup spotlight" : "Seven criteria"}</span></figcaption>
      <svg viewBox="0 0 560 330" role={hasSpotlight ? "group" : "img"} aria-label={hasSpotlight ? `${spotlight.company_name}: ${spotlight.total_score} out of 100` : "Seven criteria in the FLEDGE evaluation rubric"}>
        <g transform="translate(280 269)">
          {[88, 152, 216, 278].map(r => <circle key={r} r={r} fill="none" stroke="var(--surface)" strokeOpacity=".06" />)}
          {criteria.map((item, i) => {
            const length = hasSpotlight ? item.score * 22 : 160;
            return <g key={item.name} className="feather-fan-arm" style={{ "--feather-angle": item.angle + "deg", animationDelay: i * 45 + "ms" }}>
              <g className={hasSpotlight ? "fan-sway" : undefined} style={{ animationDelay: -i * .73 + "s" }}>
                <g className="fan-blade" data-active={selected === i} tabIndex={hasSpotlight ? 0 : undefined} role={hasSpotlight ? "button" : undefined}
                  aria-label={hasSpotlight ? item.name + ", " + item.score + " out of ten" : undefined} aria-describedby={hasSpotlight ? caption : undefined}
                  onFocus={() => select(i)} onBlur={() => select(null)} onMouseEnter={() => hasSpotlight && select(i)} onMouseLeave={() => select(null)}
                  onClick={() => hasSpotlight && select(i)} onKeyDown={e => { if (hasSpotlight && ["Enter", " "].includes(e.key)) { e.preventDefault(); select(i); } }}>
                  <path d={`M0 0 Q-34 ${-length * .57} 0 ${-length} Q34 ${-length * .57} 0 0Z`} fill={`var(--${item.color})`} />
                  <path d={`M0 -5 V${-length + 9} M0 ${-length * .47} l-12 -14 M0 ${-length * .59} l11 -14`} fill="none" stroke="var(--ink)" opacity=".5" />
                </g>
              </g>
            </g>;
          })}
          <circle r="38" fill="var(--navy-700)" stroke="var(--premium)" strokeWidth="2" />
          <text textAnchor="middle" y="2" fill="var(--surface)" fontSize="30" fontWeight="650">{hasSpotlight ? <Score total={spotlight.total_score} /> : "7"}</text>
          <text textAnchor="middle" y="20" fill="var(--premium)" fontSize="13">{hasSpotlight ? "/ 100" : "criteria"}</text>
        </g>
        <g className="fan-labels" fill="var(--navy-muted)" fontSize="16" textAnchor="middle" pointerEvents="none">
          {criteria.map(({ name, label }) => <text key={name} x={label[0]} y={label[1]}>{name}</text>)}
        </g>
      </svg>
      <ul className="fan-legend">{criteria.map((c, i) => <li key={c.name}><button disabled={!hasSpotlight} onFocus={() => select(i)} onClick={() => select(i)}><span>{c.name}</span><b>{hasSpotlight ? c.score.toFixed(1) : ""}</b></button></li>)}</ul>
        <div className="fan-caption" id={caption} aria-live="polite">
          <strong>{hasSpotlight ? (active || strongest).name : "How scoring works"}</strong>
          <p>{hasSpotlight
            ? `${(active || strongest).score} / 10${active ? "" : " · Highest criterion score"}`
            : "Each evaluation weighs seven criteria to produce a score out of 100."}</p>
        </div>
    </figure>
  );
}
