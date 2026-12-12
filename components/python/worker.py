"""Trusted demonstration worker: one JSON object in, one JSON object out."""
import json
import math
import sys


def execute(component, payload):
    if component == "batchstats":
        tasks = payload["tasks"]
        completed = sum(1 for task in tasks if task["done"])
        return {"total": len(tasks), "completed": completed, "remaining": len(tasks) - completed}
    if component == "risk":
        total = payload["total"]
        risk = min(100, round(total / 20))
        return {"customer": payload["customer"], "total": total, "risk": risk, "approved": risk < 70}
    if component == "inspect":
        value = payload["value"]
        if not math.isfinite(value):
            raise ValueError("Value must be finite")
        return {"value": value, "squared": value * value, "positive": value >= 0}
    raise ValueError("Unknown trusted component")


if __name__ == "__main__":
    try:
        payload = json.loads(sys.stdin.buffer.read(65536).decode("utf-8"))
        output = execute(sys.argv[1], payload)
        sys.stdout.buffer.write(json.dumps(output, ensure_ascii=False, allow_nan=False).encode("utf-8"))
    except (ValueError, KeyError, TypeError, IndexError) as error:
        sys.stderr.write(str(error))
        sys.exit(1)
