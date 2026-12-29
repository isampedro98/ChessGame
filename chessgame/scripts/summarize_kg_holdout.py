"""Summarize paired KG holdout data; no third-party Python dependencies."""
import json
import random
import statistics
import sys
from collections import Counter, defaultdict

def bootstrap_ratio(rows, variant, control, field):
    randomizer = random.Random(20261229)
    values = []
    for _ in range(2000):
        sample = randomizer.choices(rows, k=len(rows))
        a = sum(r["results"][control][field] for r in sample)
        b = sum(r["results"][variant][field] for r in sample)
        if a:
            values.append(100 * (b / a - 1))
    values.sort()
    return [round(values[int(0.025 * len(values))], 2), round(values[int(0.975 * len(values))], 2)] if values else None

def aggregate(rows):
    output = {"positions": len(rows)}
    for name in ("baseline", "direct", "graph"):
        xs = [r["results"][name] for r in rows]
        output[name] = {
            "nodes": sum(x["nodes"] for x in xs),
            "ms": round(sum(x["ms"] for x in xs), 2),
            "depthMean": round(statistics.mean(x["depth"] for x in xs), 2),
            "depthCounts": dict(Counter(x["depth"] for x in xs)),
            "fallbacks": sum(bool(x["fallback"]) for x in xs),
            "limited": sum(x["limited"] for x in xs),
        }
    for variant, control in (("direct", "baseline"), ("graph", "baseline"), ("graph", "direct")):
        output[variant+"_vs_"+control] = {}
        for field in ("nodes", "ms"):
            a = sum(r["results"][control][field] for r in rows)
            b = sum(r["results"][variant][field] for r in rows)
            ratios = [(r["results"][variant][field]/r["results"][control][field]-1)*100 for r in rows if r["results"][control][field]]
            output[variant+"_vs_"+control][field] = {
                "deltaPct": round(100*(b/a-1), 2) if a else None,
                "medianPct": round(statistics.median(ratios), 2) if ratios else None,
                "better": sum(r["results"][variant][field]<r["results"][control][field] for r in rows),
                "bootstrap95Pct": bootstrap_ratio(rows,variant,control,field),
            }
    return output

def summarize(data):
    summaries = {}
    for target in (3,4,5):
        rows = [r for r in data["rows"] if r["mode"]=="fixed-nodes" and r["target"]==target]
        if not rows: continue
        summaries[f"depth{target}"] = aggregate(rows)
        both = [r for r in rows if all(v["depth"]==target and not v["limited"] for v in r["results"].values())]
        summaries[f"depth{target}"]["allComplete"] = aggregate(both) if both else {"positions":0}
        summaries[f"depth{target}"]["scoreParityComplete"] = sum(len({v["score"] for v in r["results"].values()})==1 for r in both)
        summaries[f"depth{target}"]["sameMoveAll"] = sum(len({json.dumps(v["move"],sort_keys=True) for v in r["results"].values()})==1 for r in rows)
        if target==3:
            summaries[f"depth{target}"]["categories"] = {c:aggregate([r for r in rows if r["category"]==c]) for c in sorted({r["category"] for r in rows})}
    timed = [r for r in data["rows"] if r["mode"]=="150ms"]
    if timed:
        summaries["timed"] = aggregate(timed)
    qual = defaultdict(dict)
    for row in data["quality"]:
        qual[row["id"]][row["variant"]] = row
    paired = [r for r in qual.values() if len(r)==3 and all(v["lossCp"] is not None for v in r.values()) and len({(v["referenceDepth"],v["bestScore"]) for v in r.values()})==1]
    summaries["quality"] = {
        "positions":len(qual), "pairedComparableCp":len(paired),
        "meanLossCp":{v:round(statistics.mean(r[v]["lossCp"] for r in paired),2) if paired else None for v in ("baseline","direct","graph")},
        "differentMoves":sum(len({json.dumps(v["move"],sort_keys=True) for v in r.values()})>1 for r in qual.values()),
        "missedMate":{v:sum(bool(r.get(v,{}).get("missedMate")) for r in qual.values()) for v in ("baseline","direct","graph")},
        "newLosingMate":{v:sum(bool(r.get(v,{}).get("newLosingMate")) for r in qual.values()) for v in ("baseline","direct","graph")}
    }
    return summaries

if __name__=="__main__":
    data=json.load(open(sys.argv[1],encoding="utf-8"))
    print(json.dumps(summarize(data),indent=2))
