"""Summarize paired tactical trials; repeated timings are not independent puzzles."""
import json
import math
import statistics
from pathlib import Path
from collections import defaultdict

ROOT = Path(__file__).resolve().parents[2] / "docs" / "calibration"
report = json.loads((ROOT / "knowledge-graph-solve.json").read_text())
puzzles = json.loads((ROOT / "knowledge-graph-solve-corpus.json").read_text())["puzzles"]

def summarize(rows):
    groups = defaultdict(list)
    for row in rows:
        groups[row["id"]].append(row)
    variants = ("baseline", "patterns")
    majority = {v: {k: sum(r["results"][v]["solved"] for r in group) > len(group)/2
                    for k, group in groups.items()} for v in variants}
    a, b = (majority[v] for v in variants)
    wins = sum(b[k] and not a[k] for k in groups)
    losses = sum(a[k] and not b[k] for k in groups)
    n = wins + losses
    p = min(1, 2 * sum(math.comb(n, i) for i in range(min(wins, losses)+1)) / 2**n)
    out = {"puzzles": len(groups), "trialsPerVariant": len(rows), "BOnly": wins,
           "AOnly": losses, "both": sum(a[k] and b[k] for k in groups),
           "neither": sum(not a[k] and not b[k] for k in groups), "exactPairedP": p}
    for v in variants:
        values = [r["results"][v] for r in rows]
        out[v] = {"majoritySolved": sum(majority[v].values()),
                  "trialsSolved": sum(x["solved"] for x in values),
                  "meanMs": statistics.mean(x["ms"] for x in values),
                  "medianMs": statistics.median(x["ms"] for x in values),
                  "meanDepth": statistics.mean(x["depth"] for x in values),
                  "meanNodes": statistics.mean(x["nodes"] for x in values),
                  "meanNodesPerSecond": statistics.mean(x["nodes"]/max(x["ms"], .000001)*1000 for x in values),
                  "limitedTrials": sum(x["limited"] for x in values),
                  "fallbackTrials": sum(x["fallback"] is not None for x in values),
                  "overBudgetBy5ms": sum(x["ms"]>r["budget"]+5 for x,r in zip(values,rows))}
    return out

summary = {}
for budget in (150, 50):
    relevant = [r for r in report["rows"] if r["budget"] == budget]
    assert len(relevant) == (300 if budget==150 else 100)
    summary[str(budget)] = {"overall": summarize(relevant),
        "categories": {cat: summarize([r for r in relevant if r["category"]==cat])
                       for cat in sorted({p["category"] for p in puzzles})},
        "repeats": {str(i): summarize([r for r in relevant if r["repeat"]==i])
                    for i in sorted({r["repeat"] for r in relevant})}}
(ROOT / "knowledge-graph-solve-summary.json").write_text(json.dumps(summary, indent=2)+"\n")
print(json.dumps(summary, indent=2))
