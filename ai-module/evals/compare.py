"""Compare candidates specified as provider:model with optional per-million-token prices."""

import argparse
import asyncio

from .run_eval import benchmark, write_report


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "candidates", nargs="+", help="mock or provider:model[:input_USD:output_USD]"
    )
    reports = []
    for spec in parser.parse_args().candidates:
        parts = spec.split(":")
        if parts[0] not in ("mock", "openai", "anthropic") or len(parts) not in (1, 2, 4):
            parser.error("Invalid candidate")
        r = await benchmark(
            parts[0],
            parts[1] if len(parts) > 1 else "",
            float(parts[2]) if len(parts) == 4 else None,
            float(parts[3]) if len(parts) == 4 else None,
        )
        write_report(r)
        reports.append(r)
    print("Model | Accuracy | Clear accuracy | Variance | Estimated USD | Gate")
    for r in reports:
        print(
            f"{r['model']} | {r['accuracy']:.1%} | {r['clear_accuracy']:.1%} | {r['mean_variance']:.3f} | {r['estimated_usd']} | {r['passed']}"
        )
    eligible = [r for r in reports if r["passed"]]
    if not eligible:
        raise SystemExit("No candidate passed both gates")
    best = min(
        eligible,
        key=lambda r: (
            -r["accuracy"],
            r["mean_variance"],
            r["estimated_usd"] if r["estimated_usd"] is not None else float("inf"),
        ),
    )
    print("Best on this synthetic set:", best["model"])


if __name__ == "__main__":
    asyncio.run(main())
