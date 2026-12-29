"""Paired tactical-graph update benchmark summary, standard library only."""
import json
import random
import statistics
import sys

VARIANTS = ("original", "rebuild", "incremental", "cached")

def stats(rows):
    if not rows:
        return {"positions": 0}
    result = {"positions": len(rows)}
    for variant in VARIANTS:
        xs = [r["results"][variant] for r in rows]
        counters = [x["stats"] for x in xs if x["stats"]]
        result[variant] = {
            "nodes": sum(x["nodes"] for x in xs),
            "ms": round(sum(x["ms"] for x in xs), 2),
            "depth": round(statistics.mean(x["depthCompleted"] for x in xs), 3),
            "stats": {key: sum(c[key] for c in counters) for key in counters[0]} if counters else None,
        }
    for a, b in (("rebuild", "original"), ("incremental", "rebuild"), ("cached", "rebuild"), ("cached", "incremental"), ("incremental", "original"), ("cached", "original")):
        ratios = [100 * (r["results"][a]["ms"] / r["results"][b]["ms"] - 1) for r in rows]
        rng = random.Random(20261230)
        boot = []
        for _ in range(2000):
            sample = rng.choices(rows, k=len(rows))
            boot.append(100*(sum(r["results"][a]["ms"] for r in sample)/sum(r["results"][b]["ms"] for r in sample)-1))
        boot.sort()
        result[a+"_vs_"+b] = {
            "timeDeltaPct": round(100 * (sum(r["results"][a]["ms"] for r in rows)/sum(r["results"][b]["ms"] for r in rows)-1), 2),
            "medianDeltaPct": round(statistics.median(ratios), 2),
            "faster": sum(x < 0 for x in ratios),
            "bootstrap95Pct": [round(boot[50], 2), round(boot[1950], 2)]
        }
    return result

if __name__ == "__main__":
    d = json.load(open(sys.argv[1], encoding="utf-8"))
    summary = {}
    for depth in (3, 4):
        rows = [r for r in d["rows"] if r["depth"] == depth]
        summary[str(depth)] = stats(rows)
        summary[str(depth)]["complete"] = stats([r for r in rows if all(x["depthCompleted"] == depth and not x["limited"] for x in r["results"].values())])
        summary[str(depth)]["byCategory"] = {cat: stats([r for r in rows if r["category"] == cat]) for cat in sorted({r["category"] for r in rows})}
    print(json.dumps(summary, indent=2))
