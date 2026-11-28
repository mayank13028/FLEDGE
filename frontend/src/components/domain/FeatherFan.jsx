import { useState } from "react";
import { clsx } from "clsx";
import { Badge, Card } from "../ui";
import { CategoryBadge } from "./CategoryBadge";

const FEATHERS = [
  {
    name: "Traction",
    score: 8.2,
    angle: -72,
    lightFill: "var(--primary)",
    lightStroke: "var(--primary-dark)",
    darkFill: "var(--ai-bg)",
    darkStroke: "var(--navy-muted)",
    reason: "14 active cold-storage hubs with steady month-over-month throughput.",
  },
  {
    name: "Team",
    score: 7.8,
    angle: -48,
    lightFill: "var(--ai-bg)",
    lightStroke: "var(--ink)",
    darkFill: "var(--premium)",
    darkStroke: "var(--ink)",
    reason: "Founders bring prior supply-chain operations and agri-commerce execution.",
  },
  {
    name: "Market",
    score: 8.0,
    angle: -24,
    lightFill: "var(--premium)",
    lightStroke: "var(--ink)",
    darkFill: "var(--accent)",
    darkStroke: "var(--ink)",
    reason: "Addresses post-harvest perishability across tier-2 and tier-3 mandis.",
  },
  {
    name: "Funding history",
    score: 6.5,
    angle: 0,
    lightFill: "var(--accent)",
    lightStroke: "var(--ink)",
    darkFill: "var(--ai-bg)",
    darkStroke: "var(--navy-muted)",
    reason: "Bootstrapped initial hubs; modest angel bridge leaves room for clean cap table.",
  },
  {
    name: "Future planning",
    score: 7.5,
    angle: 24,
    lightFill: "var(--primary)",
    lightStroke: "var(--primary-dark)",
    darkFill: "var(--premium)",
    darkStroke: "var(--ink)",
    reason: "1-year and 3-year expansion milestones tied directly to hub payback periods.",
  },
  {
    name: "Product",
    score: 8.4,
    angle: 48,
    lightFill: "var(--ai-bg)",
    lightStroke: "var(--ink)",
    darkFill: "var(--accent)",
    darkStroke: "var(--ink)",
    reason: "Solar-assisted modular units reduce grid dependency and spoilage.",
  },
  {
    name: "Ask realism",
    score: 7.4,
    angle: 72,
    lightFill: "var(--premium)",
    lightStroke: "var(--ink)",
    darkFill: "var(--ai-bg)",
    darkStroke: "var(--navy-muted)",
    reason: "Capital ask aligns with equipment deployment and 18-month runway.",
  },
];

const DEFAULT_SUMMARY =
  "Strong unit economics across 14 rural cold-storage hubs with clear use-of-funds milestones; working-capital cycle remains a watchpoint.";

export function FeatherFan({ tone = "light" }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const active = activeIndex !== null ? FEATHERS[activeIndex] : null;
  const isDark = tone === "dark";

  const wrapperClass = isDark
    ? "rounded-xl bg-navy border border-white/20 p-4 sm:p-5 flex flex-col gap-3 text-white"
    : "p-4 sm:p-5 flex flex-col gap-3";

  const Inner = (
    <>
      <div
        className={clsx(
          "flex items-center justify-between gap-2 pb-2.5 border-b",
          isDark ? "border-white/20" : "border-border-soft"
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={clsx(
              "text-sm font-semibold truncate",
              isDark ? "text-white" : "text-ink"
            )}
          >
            Kaveri ColdChain
          </span>
          {isDark ? (
            <span className="inline-flex items-center rounded-full border border-white/20 px-2 py-0.5 text-xs font-medium text-navy-muted leading-none">
              Example
            </span>
          ) : (
            <Badge>Example</Badge>
          )}
        </div>
        {isDark ? (
          <span className="inline-flex items-center rounded-full border border-premium px-2.5 py-0.5 text-xs font-medium text-premium leading-none">
            Premium
          </span>
        ) : (
          <CategoryBadge category="premium" />
        )}
      </div>

      <svg
        viewBox="0 0 680 330"
        width="100%"
        role="img"
        aria-label="Example AI evaluation feather fan showing 7 rubric criteria and an overall score of 77 out of 100 (Premium)"
        className="block overflow-visible"
      >
        {/* 7 Feathers */}
        <g transform="translate(340 270)">
          {FEATHERS.map((f, idx) => {
            const length = f.score * 20;
            const ry = length / 2;
            const isActive = activeIndex === idx;
            const fill = isDark ? f.darkFill : f.lightFill;
            const stroke = isDark ? f.darkStroke : f.lightStroke;

            return (
              <g
                key={f.name}
                className="feather-fan-arm cursor-pointer focus:outline-none"
                style={{
                  "--feather-angle": `${f.angle}deg`,
                  animationDelay: `${idx * 60}ms`,
                }}
                tabIndex={0}
                role="button"
                aria-pressed={isActive}
                aria-label={`${f.name} ${f.score.toFixed(1)} out of 10`}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onFocus={() => setActiveIndex(idx)}
                onBlur={() => setActiveIndex(null)}
                onClick={() =>
                  setActiveIndex((cur) => (cur === idx ? null : idx))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveIndex((cur) => (cur === idx ? null : idx));
                  }
                }}
              >
                <ellipse
                  cx={0}
                  cy={-ry}
                  rx={16}
                  ry={ry}
                  fill={fill}
                  stroke={isActive ? (isDark ? "#ffffff" : "var(--ink)") : stroke}
                  strokeOpacity={isActive ? 1 : 0.45}
                  strokeWidth={isActive ? 2 : 1}
                />
                <line
                  x1={0}
                  y1={-12}
                  x2={0}
                  y2={-length + 8}
                  stroke="var(--ink)"
                  strokeOpacity={0.35}
                  strokeWidth={1.5}
                />
              </g>
            );
          })}
        </g>

        {/* Centre score circle */}
        <g transform="translate(340 270)" pointerEvents="none">
          <circle
            cx={0}
            cy={0}
            r={44}
            fill={isDark ? "var(--navy)" : "var(--surface)"}
            stroke="var(--premium)"
            strokeWidth={3}
          />
          <text
            x={0}
            y={-2}
            textAnchor="middle"
            fill={isDark ? "#ffffff" : "var(--ink)"}
            fontSize="24"
            fontWeight="600"
            className="tabular-nums"
          >
            77
          </text>
          <text
            x={0}
            y={17}
            textAnchor="middle"
            fill={isDark ? "var(--premium)" : "var(--ink)"}
            fontSize="11"
            fontWeight="500"
          >
            Premium
          </text>
        </g>

        {/* In-SVG tip labels (hidden below md) */}
        <g className="hidden md:block" pointerEvents="none">
          {FEATHERS.map((f) => {
            const length = f.score * 20;
            const tipR = length + 12;
            const rad = (f.angle * Math.PI) / 180;
            const x = 340 + tipR * Math.sin(rad);
            const y = 270 - tipR * Math.cos(rad) + (f.angle === 0 ? -4 : 4);
            const anchor =
              f.angle < 0 ? "end" : f.angle === 0 ? "middle" : "start";

            return (
              <text
                key={`${f.name}-label`}
                x={x}
                y={y}
                textAnchor={anchor}
                fill={isDark ? "var(--navy-muted)" : "var(--text)"}
                fontSize="12"
                fontWeight="500"
                className="tabular-nums"
              >
                {f.name} {f.score.toFixed(1)}
              </text>
            );
          })}
        </g>
      </svg>

      {/* Compact 2-column legend below md */}
      <ul
        className={clsx(
          "grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs md:hidden",
          isDark ? "text-white" : "text-text"
        )}
        aria-label="Example criteria scores"
      >
        {FEATHERS.map((f, idx) => {
          const fill = isDark ? f.darkFill : f.lightFill;
          return (
            <li key={f.name}>
              <button
                type="button"
                onClick={() => setActiveIndex((cur) => (cur === idx ? null : idx))}
                className={clsx(
                  "flex w-full items-center justify-between gap-2 rounded px-1.5 py-1 text-left",
                  isDark ? "hover:bg-white/10" : "hover:bg-surface-muted"
                )}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-ink/30"
                    style={{ backgroundColor: fill }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium">{f.name}</span>
                </span>
                <span
                  className={clsx(
                    "font-semibold tabular-nums shrink-0",
                    isDark ? "text-premium" : "text-ink"
                  )}
                >
                  {f.score.toFixed(1)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* Live caption / AI summary */}
      <div
        aria-live="polite"
        className={clsx(
          "rounded-lg bg-ai-bg px-3.5 py-2.5 text-xs leading-relaxed min-h-[52px] flex items-center",
          isDark
            ? "text-navy border border-white/20"
            : "text-ink border border-ink/25"
        )}
      >
        {active ? (
          <p>
            <strong className="font-semibold tabular-nums">
              {active.name} {active.score.toFixed(1)}:
            </strong>{" "}
            {active.reason}
          </p>
        ) : (
          <p>
            <strong className="font-semibold">AI evaluation summary: </strong>
            {DEFAULT_SUMMARY}
          </p>
        )}
      </div>

      <p
        className={clsx(
          "text-xs text-center",
          isDark ? "text-navy-muted" : "text-text-muted"
        )}
      >
        Seven feathers, seven criteria. Every score comes with reasons.
      </p>
    </>
  );

  if (isDark) {
    return <div className={wrapperClass}>{Inner}</div>;
  }

  return (
    <Card variant="premium" className={wrapperClass}>
      {Inner}
    </Card>
  );
}
