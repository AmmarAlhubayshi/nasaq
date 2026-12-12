"""Code-only structural Graphify extraction. No model imports or semantic calls."""
import json
import os
from collections import Counter
from pathlib import Path

os.environ["GRAPHIFY_NO_AUTO_REFRESH"] = "1"

from graphify.extract import extract
from graphify.build import build_from_json
from graphify.cluster import cluster, score_all
from graphify.export import to_json


def build():
    root = Path(__file__).resolve().parent.parent
    output = root / "graphify-out"
    output.mkdir(exist_ok=True)
    extensions = {".ts", ".tsx", ".js", ".mjs", ".cjs", ".py", ".c", ".cpp", ".cs"}
    files = sorted(
        path
        for folder in ("src", "components", "scripts", "tests", "skills", "templates", "extensions")
        for path in (root / folder).rglob("*")
        if path.is_file() and path.suffix in extensions and not any(part.lower() in {"__pycache__", "obj", "bin", "node_modules", "dist"} for part in path.parts)
    )
    if not files:
        raise SystemExit("No source files. Existing graph was not modified.")
    print(f"Code-only corpus: {len(files)} files. Docs, assets, dependency folders and user data excluded.")
    extraction = extract(files, cache_root=output, root=root, parallel=False)
    graph = build_from_json(extraction, root=root, directed=True)
    if graph.number_of_nodes() == 0:
        raise SystemExit("Empty extraction. Existing graph was not modified.")
    communities = cluster(graph)
    cohesion = score_all(graph, communities)
    labels = {}
    for community, members in communities.items():
        counts = Counter(str(graph.nodes[node].get("source_file", "unknown")).split("/")[0] for node in members)
        labels[community] = counts.most_common(1)[0][0] if counts else "source"
    if not to_json(graph, communities, str(output / "graph.json"), force=True, community_labels=labels):
        raise SystemExit("Graph export refused.")
    links = []
    for source, target, data in graph.edges(data=True):
        if source not in graph or target not in graph:
            raise SystemExit("Graph integrity error: dangling edge")
        links.append((source, target, data))
    report = [
        "# Nasaq code knowledge graph", "",
        "Structural AST extraction only. No model-based semantic extraction, paid APIs, documents or user data.", "",
        "Model tokens: input 0 / output 0.",
        f"Files: {len(files)}; nodes: {graph.number_of_nodes()}; edges: {graph.number_of_edges()}; communities: {len(communities)}.", "",
        "## Communities", "",
    ]
    for community, members in communities.items():
        report.append(f"- {community}: {labels[community]}; {len(members)} nodes; cohesion {cohesion.get(community, 0)}")
    report += ["", "## Source files", ""]
    report.extend(f"- {path.relative_to(root).as_posix()}" for path in files)
    (output / "GRAPH_REPORT.md").write_text("\n".join(report) + "\n", encoding="utf-8")
    (output / "manifest.json").write_text(json.dumps({"mode": "code-only", "modelTokens": 0, "files": [path.relative_to(root).as_posix() for path in files]}, indent=2), encoding="utf-8")
    print(f"Built local graph: {graph.number_of_nodes()} nodes, {len(links)} edges. Model tokens: 0.")


if __name__ == "__main__":
    build()
