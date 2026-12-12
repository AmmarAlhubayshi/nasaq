"""Build a project-local, code-only Graphify graph. No semantic or model extraction."""
import json
import os
from pathlib import Path

os.environ["GRAPHIFY_NO_AUTO_REFRESH"] = "1"
from graphify.extract import extract
from graphify.build import build_from_json
from graphify.cluster import cluster
from graphify.export import to_json


def build():
    root = Path(__file__).resolve().parent.parent
    output = root / "graphify-out"
    output.mkdir(exist_ok=True)
    files = sorted(list(root.glob("*.mjs")) + list((root / "public").glob("*.js")) + list((root / "scripts").glob("*.py")))
    extraction = extract(files, cache_root=output, root=root, parallel=False)
    graph = build_from_json(extraction, root=root, directed=True)
    if not graph.number_of_nodes():
        raise SystemExit("No extracted code symbols; existing graph was not replaced.")
    communities = cluster(graph)
    if not to_json(graph, communities, str(output / "graph.json"), force=True):
        raise SystemExit("Export failed.")
    summary = {"mode": "code-only", "modelTokens": 0, "files": [str(file.relative_to(root)) for file in files], "nodes": graph.number_of_nodes(), "edges": graph.number_of_edges()}
    (output / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    build()
