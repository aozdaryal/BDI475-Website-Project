"""Builds assets/geo/us-states.json, the state outlines drawn under the map.

Source: states-10m.json from the us-atlas package (https://github.com/topojson/us-atlas),
which redistributes the US Census Bureau's 2017 cartographic boundary files.
Only the 48 contiguous states and DC are kept, since every city in the data is there.

Run from the repository root:  python scripts/build_us_map.py path/to/states-10m.json
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "assets" / "geo" / "us-states.json"
SKIP = {"02", "15", "60", "66", "69", "72", "78"}


def decode_arcs(topo):
    sx, sy = topo["transform"]["scale"]
    tx, ty = topo["transform"]["translate"]
    arcs = []
    for arc in topo["arcs"]:
        x = y = 0
        points = []
        for dx, dy in arc:
            x += dx
            y += dy
            points.append([round(x * sx + tx, 3), round(y * sy + ty, 3)])
        arcs.append(points)
    return arcs


def ring(indexes, arcs):
    points = []
    for i in indexes:
        arc = arcs[i] if i >= 0 else arcs[~i][::-1]
        points.extend(arc if not points else arc[1:])
    return points


def main():
    topo = json.loads(Path(sys.argv[1]).read_text())
    arcs = decode_arcs(topo)
    features = []
    for g in topo["objects"]["states"]["geometries"]:
        if g["id"] in SKIP:
            continue
        if g["type"] == "Polygon":
            coords = [ring(r, arcs) for r in g["arcs"]]
        else:
            coords = [[ring(r, arcs) for r in poly] for poly in g["arcs"]]
        features.append({"type": "Feature", "properties": {"name": g["properties"]["name"]},
                         "geometry": {"type": g["type"], "coordinates": coords}})
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps({"type": "FeatureCollection", "features": features}, separators=(",", ":")))
    print(f"Wrote {OUTPUT.relative_to(ROOT)}: {len(features)} states, {OUTPUT.stat().st_size / 1e3:.0f} KB")


if __name__ == "__main__":
    main()
