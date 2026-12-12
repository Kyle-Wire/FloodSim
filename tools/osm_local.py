"""OpenStreetMap for a box from a local .osm.pbf extract, in the shape FloodSim's Overpass query returns.
python tools/osm_local.py --dir <folder of .osm.pbf extracts> --bbox w,s,e,n   -> JSON on stdout, exit 3 if no extract covers the box

Why: overpass-api.de banned THE-COW's address for good (10 Dec 2026) and the public mirrors fail for hours at a time.
A Geofabrik state extract (ODbL, the same data) on disk answers the one query src/ingest.js sends:
    (way["building"]; relation["building"]["type"="multipolygon"]; way["highway"]; way["waterway"];)(bbox); out geom;
Each way comes back whole (as "out geom" gives it) when any of its nodes is in the box or a segment crosses it; a
building multipolygon comes back with its member ways' geometry when any member touches the box.
Needs pyosmium (pip install osmium). The answer carries the extract's file name and replication timestamp.

--merge (server: FLOODSIM_OSM_MERGE=1): read EVERY extract whose box covers the area and join the answers by element id.
Without it the smallest covering extract with any answer wins, which near a state line can be the neighbour's
(Geofabrik state boxes overlap; river EXP-107, 12 Dec 2026), missing roads and buildings on the home side.
"""
import argparse, glob, json, os, sys
import osmium

KEYS = ("building", "highway", "waterway")


def crosses(g, w, s, e, n):
    """Any vertex inside the box, or any segment crossing it (Liang-Barsky)."""
    for lon, lat in g:
        if w <= lon <= e and s <= lat <= n: return True
    for (x0, y0), (x1, y1) in zip(g, g[1:]):
        dx, dy = x1 - x0, y1 - y0; t0, t1 = 0.0, 1.0; ok = True
        for p, q in ((-dx, x0 - w), (dx, e - x0), (-dy, y0 - s), (dy, n - y0)):
            if p == 0:
                if q < 0: ok = False; break
            else:
                t = q / p
                if p < 0: t0 = max(t0, t)
                else: t1 = min(t1, t)
                if t0 > t1: ok = False; break
        if ok: return True
    return False


def covers(path, w, s, e, n):
    try: b = osmium.io.Reader(path).header().box()
    except Exception: return True
    if not b.valid(): return True
    return b.bottom_left.lon <= w and b.bottom_left.lat <= s and b.top_right.lon >= e and b.top_right.lat >= n


def extract(path, w, s, e, n):
    rels = {}
    for o in osmium.FileProcessor(path, osmium.osm.RELATION):
        t = o.tags
        if "building" in t and t.get("type") == "multipolygon":
            rels[o.id] = dict(tags={x.k: x.v for x in t}, members=[(m.ref, m.role) for m in o.members if m.type == "w"])
    want = {ref for r in rels.values() for ref, _ in r["members"]}
    els, member_geom = [], {}
    for o in osmium.FileProcessor(path, osmium.osm.NODE | osmium.osm.WAY).with_locations():
        if not o.is_way(): continue
        tagged = any(k in o.tags for k in KEYS)
        if not tagged and o.id not in want: continue
        try: g = [(nd.location.lon, nd.location.lat) for nd in o.nodes if nd.location.valid()]
        except Exception: continue
        if len(g) < 2 or len(g) != len(o.nodes): continue      # a way cut by the extract's edge: not whole, leave it out
        hit = crosses(g, w, s, e, n)
        if o.id in want and hit: member_geom[o.id] = g
        elif o.id in want: member_geom.setdefault(o.id, g)
        if tagged and hit:
            els.append(dict(type="way", id=o.id, tags={x.k: x.v for x in o.tags}, geometry=[dict(lat=round(la, 7), lon=round(lo, 7)) for lo, la in g]))
    for rid, r in rels.items():
        mem = [(ref, role, member_geom.get(ref)) for ref, role in r["members"]]
        if not any(g and crosses(g, w, s, e, n) for _, _, g in mem): continue
        els.append(dict(type="relation", id=rid, tags=r["tags"], members=[dict(type="way", ref=ref, role=role, **({"geometry": [dict(lat=round(la, 7), lon=round(lo, 7)) for lo, la in g]} if g else {})) for ref, role, g in mem]))
    return els


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--dir", required=True); ap.add_argument("--bbox", required=True)
    ap.add_argument("--merge", action="store_true", help="join every covering extract (default: the smallest covering one with an answer)")
    ap.add_argument("--compare", help="an Overpass answer for the same box (JSON): print how the extract's answer differs, write nothing else"); a = ap.parse_args()
    w, s, e, n = map(float, a.bbox.split(","))
    files = sorted(f for f in glob.glob(os.path.join(a.dir, "*.osm.pbf")) + glob.glob(os.path.join(a.dir, "*.osm")) if covers(f, w, s, e, n))
    if not files: print(f"no extract in {a.dir} covers {a.bbox}", file=sys.stderr); sys.exit(3)
    if a.merge:
        # every covering extract; an element in two of them keeps the copy with more geometry (a way cut at one
        # extract's edge is left out there, so the whole copy wins)
        size = lambda x: len(x.get("geometry") or []) + sum(len(m.get("geometry") or []) for m in x.get("members") or [])
        got, used = {}, []
        for f in sorted(files, key=os.path.getsize):
            els = extract(f, w, s, e, n)
            if els: used.append(f)
            for x in els:
                k = (x["type"], x["id"])
                if k not in got or size(x) > size(got[k]): got[k] = x
        els = list(got.values()); f = used[0] if used else files[0]; names = [os.path.basename(u) for u in used] or [os.path.basename(f)]
    else:
        best = None
        for f in sorted(files, key=os.path.getsize):               # the smallest covering extract first (a city cut before its state)
            els = extract(f, w, s, e, n)
            if best is None or len(els) > len(best[1]): best = (f, els)
            if els: break
        f, els = best; names = [os.path.basename(f)]
    if a.compare:
        ref = json.load(open(a.compare, encoding="utf-8"))["elements"]; A = {(e["type"], e["id"]): e for e in ref}; B = {(e["type"], e["id"]): e for e in els}
        kind = lambda e: next((k for k in KEYS if k in e.get("tags", {})), "other")
        same = [k for k in A if k in B]; geo = sum(1 for k in same if A[k].get("geometry") == B[k].get("geometry")); tag = sum(1 for k in same if A[k].get("tags") == B[k].get("tags"))
        print(f"overpass {len(A)} elements, extract {len(B)} ({os.path.basename(f)}); in both {len(same)}; of those, same geometry {geo}, same tags {tag}")
        for name, X, Y in (("only in overpass", A, B), ("only in extract", B, A)):
            d = [X[k] for k in X if k not in Y]; c = {}
            for e in d: c[kind(e)] = c.get(kind(e), 0) + 1
            print(f"  {name}: {len(d)} {c}")
        return
    try: ts = osmium.io.Reader(f).header().get("osmosis_replication_timestamp") or ""
    except Exception: ts = ""
    json.dump(dict(version=0.6, generator="FloodSim tools/osm_local.py", osm3s=dict(timestamp_osm_base=ts, copyright="OpenStreetMap contributors, ODbL 1.0", extract=",".join(names)), elements=els), sys.stdout)


if __name__ == "__main__":
    main()
