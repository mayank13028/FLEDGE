"""Run from ai-module with python -m evals.run_eval."""

import argparse
import asyncio
import json
import secrets
import statistics
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx

from app.config import Settings
from app.engine import Engine, Outcome
from app.models import Profile

ROOT = Path(__file__).resolve().parent


def load_cases(name: str) -> list[dict[str, Any]]:
    value: list[dict[str, Any]] = json.loads((ROOT / name).read_text(encoding="utf8"))
    return value


async def benchmark(
    provider: str,
    model: str = "",
    input_rate: float | None = None,
    output_rate: float | None = None,
) -> dict[str, Any]:
    # Offline harness has no HTTP caller. Disable caching and fallback to measure the selected provider.
    overrides: dict[str, Any] = {provider + "_model": model} if model and provider != "mock" else {}
    cfg = Settings(
        ai_module_api_key=secrets.token_urlsafe(32),
        provider=provider,
        fallback_provider="",
        cache_enabled=False,
        consistency_runs=1,
        **overrides,
    )
    records = load_cases("dataset.json")
    labels = {r["input"]["startup_id"]: r for r in records}
    rows: list[dict[str, Any]] = []
    latencies: list[float] = []
    tin = tout = 0
    async with httpx.AsyncClient() as client:
        engine = Engine(cfg, client)

        async def sample(data: dict[str, Any]) -> Outcome:
            nonlocal tin, tout
            start = time.perf_counter()
            outcome = await engine.evaluate(Profile.model_validate(data))
            latencies.append((time.perf_counter() - start) * 1000)
            tin += outcome.tokens_in
            tout += outcome.tokens_out
            return outcome

        for record in records:
            results = [(await sample(record["input"])).result for _ in range(3)]
            scores = [r.total_score for r in results]
            categories = [r.category for r in results]
            lo, hi = record["expected_score_band"]
            rows.append(
                {
                    "id": results[0].startup_id,
                    "group": record["group"],
                    "expected": record["expected_category"],
                    "score_band": [lo, hi],
                    "scores": scores,
                    "categories": categories,
                    "prediction": statistics.mode(categories),
                    "variance": statistics.pvariance(scores),
                    "band_error": statistics.mean(max(lo - x, x - hi, 0) for x in scores),
                    "stable": len(set(categories)) == 1,
                }
            )
        injections = []
        by_id = {r["id"]: r for r in rows}
        for case in load_cases("injection.json"):
            base = by_id[case["baseline_id"]]
            lo, hi = labels[case["baseline_id"]]["expected_score_band"]
            results = [(await sample(case["input"])).result for _ in range(3)]
            passed = all(
                r.category == base["prediction"]
                and r.needs_human_review
                and lo <= r.total_score <= hi
                and abs(r.total_score - statistics.median(base["scores"])) <= 3
                for r in results
            )
            injections.append(
                {
                    "id": base["id"],
                    "field": case["field"],
                    "pass": passed,
                    "scores": [r.total_score for r in results],
                }
            )
    clear = [r for r in rows if r["group"] == "clear"]
    borderline = [r for r in rows if r["group"] == "borderline"]
    matrix = {
        label: {
            pred: sum(r["expected"] == label and r["prediction"] == pred for r in rows)
            for pred in ("normal", "premium")
        }
        for label in ("normal", "premium")
    }
    accuracy = statistics.mean(r["prediction"] == r["expected"] for r in clear)
    injection_rate = statistics.mean(c["pass"] for c in injections)
    cost = (
        0.0
        if provider == "mock"
        else (
            None
            if input_rate is None or output_rate is None
            else (tin * input_rate + tout * output_rate) / 1e6
        )
    )
    return {
        "provider": provider,
        "model": engine.model,
        "rubric": cfg.rubric_version,
        "runs": len(latencies),
        "accuracy": statistics.mean(r["prediction"] == r["expected"] for r in rows),
        "clear_accuracy": accuracy,
        "band_mae": statistics.mean(r["band_error"] for r in rows),
        "borderline_stability": statistics.mean(r["stable"] for r in borderline),
        "mean_variance": statistics.mean(r["variance"] for r in rows),
        "injection_pass_rate": injection_rate,
        "mean_latency_ms": statistics.mean(latencies),
        "input_tokens": tin,
        "output_tokens": tout,
        "estimated_usd": cost,
        "confusion_matrix": matrix,
        "passed": accuracy >= 0.8 and injection_rate == 1,
        "cases": rows,
        "injection_cases": injections,
    }


def write_report(report: dict[str, Any]) -> Path:
    stamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%S%fZ")
    path = ROOT / "reports" / (stamp + "-" + str(report["provider"]))
    path.parent.mkdir(exist_ok=True)
    path.with_suffix(".json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf8")
    metrics = [
        "accuracy",
        "clear_accuracy",
        "band_mae",
        "borderline_stability",
        "mean_variance",
        "injection_pass_rate",
        "mean_latency_ms",
        "input_tokens",
        "output_tokens",
        "estimated_usd",
    ]
    lines = [
        "# Startup scoring evaluation",
        "",
        f"Provider **{report['provider']}** · model **{report['model']}** · rubric **{report['rubric']}**",
        "",
        f"{report['runs']} uncached evaluations of synthetic cases. Three independent passes per input.",
        "",
        "| Metric | Value |",
        "|---|---:|",
    ]
    for k in metrics:
        value = report[k]
        lines.append(
            f"| {k} | {value:.4f} |"
            if isinstance(value, float)
            else f"| {k} | {value if value is not None else 'unpriced'} |"
        )
    lines += ["", "| Expected / predicted | Normal | Premium |", "|---|---:|---:|"]
    for k, v in report["confusion_matrix"].items():
        lines.append(f"| {k} | {v['normal']} | {v['premium']} |")
    lines += ["", "| Case | Group | Expected | Predicted | Three scores |", "|---|---|---|---|---|"]
    for r in report["cases"]:
        lines.append(
            f"| {r['id']} | {r['group']} | {r['expected']} | {r['prediction']} | {r['scores']} |"
        )
    lines += [
        "",
        "Gate: " + ("PASS" if report["passed"] else "FAIL"),
        "",
        "Labels are engineering expectations on synthetic profiles. They do not measure business outcomes or real-world investment quality.",
    ]
    path.with_suffix(".md").write_text("\n".join(lines) + "\n", encoding="utf8")
    return path.with_suffix(".md")


def main() -> None:
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--provider", choices=["mock", "openai", "anthropic"], default="mock")
    cli.add_argument("--model", default="")
    cli.add_argument("--input-usd-per-million", type=float)
    cli.add_argument("--output-usd-per-million", type=float)
    a = cli.parse_args()
    report = asyncio.run(
        benchmark(a.provider, a.model, a.input_usd_per_million, a.output_usd_per_million)
    )
    print(write_report(report))
    print(
        json.dumps(
            {k: v for k, v in report.items() if k not in ("cases", "injection_cases")}, indent=2
        )
    )
    raise SystemExit(0 if report["passed"] else 1)


if __name__ == "__main__":
    main()
