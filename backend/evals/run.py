"""Score the readers on labelled messages.

    python -m evals.run            rules only (instant)
    python -m evals.run --model    rules, model and both (needs the language model running)
"""

import argparse
import json
import sys
import time
from collections import Counter
from datetime import datetime
from pathlib import Path

from app.assistant import llm
from app.assistant.parser import PLANT_TZ, Reading, match_name, read
from app.assistant.service import complete, merge
from app.config import get_settings
from app.seed import PARTNERS, VENDORS

V = {v[0]: v[1] for v in VENDORS}
P = {p[0]: p[1] for p in PARTNERS}
NOW = datetime(2026, 12, 23, 12, tzinfo=PLANT_TZ)
FIELDS = {"material": "material", "kg": "quantity_kg", "vendor": "vendor_id", "batch": "batch_id",
          "partner": "partner_id", "bin": "bin_id", "metric": "metric", "group": "group_by"}


def model_alone(m: llm.ModelReading | None) -> Reading:
    """What the model says with no checks, for comparison."""
    if m is None:
        return Reading()
    name = (m.name or "").lower()
    return Reading(intent=m.intent, material=m.material, quantity_kg=m.quantity_kg,
                   metric=m.metric, group_by=m.group_by, vendor_id=match_name(name, V, 0.72),
                   partner_id=match_name(name, P, 0.72))


def mistakes(want: dict, got: Reading) -> list[str]:
    wrong = [] if got.intent == want["intent"] else [f"intent {got.intent}"]
    for key, attr in FIELDS.items():
        value = getattr(got, attr)
        if key in want and value != want[key]:
            wrong.append(f"{key} {value!r}")
    return wrong


def score(name: str, cases: list[dict], readings: list[Reading], show: bool) -> dict:
    results = [mistakes(c, r) for c, r in zip(cases, readings, strict=True)]
    total, right = Counter(c["lang"] for c in cases), Counter()
    for c, wrong in zip(cases, results, strict=True):
        right[c["lang"]] += not wrong
        if wrong and show:
            print(f"  [{name}] {c['text']}  ->  {', '.join(wrong)}")
    intent = sum(r.intent == c["intent"] for c, r in zip(cases, readings, strict=True))
    return {"reader": name, "intent": round(intent / len(cases), 3),
            "all_fields": round(sum(right.values()) / len(cases), 3),
            "by_language": {k: f"{right[k]}/{n}" for k, n in total.items()}}


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # Windows cannot write Hindi to a file otherwise
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", action="store_true")
    parser.add_argument("--set", default="messages.jsonl")
    parser.add_argument("--quiet", action="store_true")
    parser.add_argument("--min", type=float, default=0, help="fail below this share, rules reader")
    args = parser.parse_args()
    lines = (Path(__file__).parent / args.set).read_text(encoding="utf-8").splitlines()
    cases = [json.loads(line) for line in lines if line.strip()]
    rules = [read(c["text"], V, P, NOW) for c in cases]
    report = [score("rules", cases, rules, not args.quiet)]
    if args.model:
        times = []

        def ask(case):
            start = time.perf_counter()
            answer, _ = llm.read(case["text"])
            times.append(time.perf_counter() - start)
            return answer

        ask(cases[0])
        times.clear()
        answers = [ask(c) for c in cases]
        if None in answers:
            raise SystemExit(f"The model left {answers.count(None)} messages unanswered, so its "
                             "score would mean nothing. Free the processor or raise "
                             "CIRCULENS_LLM_TIMEOUT_S, then run again.")
        name = get_settings().llm_model
        report.append(score(name, cases, [model_alone(a) for a in answers], False))
        both = [merge(read(c["text"], V, P, NOW), a, c["text"], V, P) if a else r
                for c, a, r in zip(cases, answers, rules, strict=True)]
        report.append(score("both", cases, both, False))
        # What runs in the app: the model is asked only when the rules leave a gap.
        shipped = [r if complete(r) else b for r, b in zip(
            [read(c["text"], V, P, NOW) for c in cases], both, strict=True)]
        report.append(score("shipped", cases, shipped, not args.quiet)
                      | {"answered_without_model": sum(map(complete, rules))})
        times.sort()
        report.append({"model_seconds_median": round(times[len(times) // 2], 2)})
    print(json.dumps(report, indent=2, ensure_ascii=False))
    if report[0]["all_fields"] < args.min:
        raise SystemExit(f"rules reader fell below {args.min}")


if __name__ == "__main__":
    main()
