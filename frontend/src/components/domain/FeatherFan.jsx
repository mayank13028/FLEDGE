import { useEffect, useId, useState } from "react";

export const criteria = [
  { name: "Traction", score: 8.2, angle: -72, color: "ai-bg", label: [93, 230], reason: "Fourteen cold-storage hubs report steady monthly throughput." },
  { name: "Team", score: 7.8, angle: -48, color: "premium", label: [107, 155], reason: "The founders have run supply chains and traded agricultural produce." },
  { name: "Market", score: 8.0, angle: -24, color: "accent", label: [170, 88], reason: "The hubs address spoilage in markets with limited access to cold storage." },
  { name: "Funding history", score: 6.5, angle: 0, color: "ai-bg", label: [278, 65], reason: "An angel round followed the first bootstrapped hubs." },
  { name: "Future planning", score: 7.5, angle: 24, color: "premium", label: [398, 88], reason: "Expansion milestones are tied to the time each hub takes to pay for itself." },
  { name: "Product", score: 8.4, angle: 48, color: "accent", label: [448, 155], reason: "Solar-assisted units keep produce cool through grid outages." },
  { name: "Ask realism", score: 7.4, angle: 72, color: "ai-bg", label: [471, 230], reason: "The funding ask covers equipment and eighteen months of operations." },
];

function Score() {
  const [value, setValue] = useState(77);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame;
    function update() {
      cancelAnimationFrame(frame);
      if (motion.matches) { setValue(77); return; }
      setValue(0);
      const start = performance.now();
      function tick(now) {
        const progress = Math.min(1, (now - start) / 950);
        setValue(Math.round(77 * (1 - (1 - progress) ** 3)));
        if (progress < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }
    update();
    motion.addEventListener("change", update);
    return () => { cancelAnimationFrame(frame); motion.removeEventListener("change", update); };
  }, []);
  return value;
}

export function FeatherFan({ scene = "hero" }) {
  const [selected, select] = useState(null);
  const caption = useId();
  const hero = scene === "hero";
  const closed = scene === "closed";
  const active = criteria[selected];
  return (
    <figure className={hero ? "fan hero-fan" : "fan scene-fan"}>
      {hero && <figcaption className="fan-heading"><strong>Kaveri ColdChain</strong><span>Example evaluation</span></figcaption>}
      <svg viewBox="0 0 560 330" role={hero ? "group" : "img"} aria-label={closed ? "Closed fan. Evaluation pending." : "Seven evaluation criteria. Example score 77 out of 100."}>
        <g transform="translate(280 269)">
          {[88, 152, 216, 278].map(r => <circle key={r} r={r} fill="none" stroke="var(--surface)" strokeOpacity=".06" />)}
          {criteria.map((item, i) => {
            const length = item.score * 22;
            return <g key={item.name} className="feather-fan-arm" style={{ "--feather-angle": (closed ? item.angle / 10 : item.angle) + "deg", animationDelay: i * 45 + "ms" }}>
              <g className={hero ? "fan-sway" : undefined} style={{ animationDelay: -i * .73 + "s" }}>
                <g className="fan-blade" data-active={selected === i} tabIndex={hero ? 0 : undefined} role={hero ? "button" : undefined}
                  aria-label={hero ? item.name + ", " + item.score + " out of ten" : undefined} aria-describedby={hero ? caption : undefined}
                  onFocus={() => select(i)} onBlur={() => select(null)} onMouseEnter={() => hero && select(i)} onMouseLeave={() => select(null)}
                  onClick={() => hero && select(i)} onKeyDown={e => { if (hero && ["Enter", " "].includes(e.key)) { e.preventDefault(); select(i); } }}>
                  <path d={`M0 0 Q-34 ${-length * .57} 0 ${-length} Q34 ${-length * .57} 0 0Z`} fill={`var(--${item.color})`} />
                  <path d={`M0 -5 V${-length + 9} M0 ${-length * .47} l-12 -14 M0 ${-length * .59} l11 -14`} fill="none" stroke="var(--ink)" opacity=".5" />
                </g>
              </g>
            </g>;
          })}
          <circle r="38" fill="var(--navy-700)" stroke="var(--premium)" strokeWidth="2" />
          <text textAnchor="middle" y="2" fill="var(--surface)" fontSize={closed ? 18 : 30} fontWeight="650">{closed ? "In" : <Score />}</text>
          <text textAnchor="middle" y="20" fill="var(--premium)" fontSize="13">{closed ? "review" : "/ 100"}</text>
        </g>
        {hero && <g className="fan-labels" fill="var(--navy-muted)" fontSize="16" textAnchor="middle" pointerEvents="none">
          {criteria.map(({ name, label }) => <text key={name} x={label[0]} y={label[1]}>{name}</text>)}
        </g>}
      </svg>
      {hero && <>
        <ul className="fan-legend">{criteria.map((c, i) => <li key={c.name}><button onFocus={() => select(i)} onClick={() => select(i)}><span>{c.name}</span><b>{c.score.toFixed(1)}</b></button></li>)}</ul>
        <div className="fan-caption" id={caption} aria-live="polite">
          <strong>{active ? active.name + " · " + active.score.toFixed(1) + "/10" : "AI summary"}</strong>
          <p>{active ? active.reason : "Strong hub economics. Working capital is the main risk as the network expands."}</p>
        </div>
      </>}
    </figure>
  );
}
