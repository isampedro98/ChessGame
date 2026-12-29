"""Summarize the frozen geometric motif and bounded fork-witness experiment."""
import collections
import json
import sys

def summarize(d):
    rows=d["rows"]
    moves=[m for row in rows for m in row["results"]]
    motifs=[(m,p) for m in moves for p in m["patterns"]]
    forks=[(m,p) for m,p in motifs if p["kind"]=="fork"]
    def totals(rs):
        ms=[m for r in rs for m in r["results"]]
        return {"positions":len(rs),"legalMoves":len(ms),
                "patternMoves":sum(bool(m["patterns"]) for m in ms),
                "motifs":dict(collections.Counter(p["kind"] for m in ms for p in m["patterns"])),
                "captureOrCheck":sum(m["capture"] or m["check"] for m in ms),
                "union":sum(bool(m["patterns"] or m["capture"] or m["check"]) for m in ms),
                "mates":sum(m["mate"] for m in ms)}
    def coverage(complete):
        chosen=[]
        for row in rows:
            ref=row.get("ref")
            if not ref or not ref["move"] or ref["scoreCp"] is None or ref["depthCompleted"]<1: continue
            if complete and (ref["limited"] or ref["depthCompleted"]!=3): continue
            chosen.append(next(m for m in row["results"] if m["move"]==ref["move"]))
        return {"positions":len(chosen),"patterns":sum(bool(m["patterns"]) for m in chosen),
                "captureOrCheck":sum(m["capture"] or m["check"] for m in chosen),
                "union":sum(bool(m["patterns"] or m["capture"] or m["check"]) for m in chosen)}
    return {"totals":totals(rows),"positionsWithPatterns":sum(any(m["patterns"] for m in r["results"]) for r in rows),
            "allBestMoveCoverage":coverage(False),"completedDepth3Coverage":coverage(True),
            "byCategory":{c:totals([r for r in rows if r["category"]==c]) for c in sorted({r["category"] for r in rows})},
            "forkWitnesses":{"total":len(forks),"confirmed":sum(p["witness"]["guaranteed"] for m,p in forks),
                             "confirmedMate":sum(m["mate"] and p["witness"]["guaranteed"] for m,p in forks),
                             "confirmedMaterial":sum(not m["mate"] and p["witness"]["guaranteed"] for m,p in forks),
                             "notConfirmed":sum(not p["witness"]["guaranteed"] for m,p in forks)},
            "example":d["example"],"mateExamples":d["mateExamples"]}
if __name__=="__main__":
    print(json.dumps(summarize(json.load(open(sys.argv[1],encoding="utf-8"))),indent=2))
