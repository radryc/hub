#!/usr/bin/env python3
"""Build the hub coverage snapshot from Go and Python coverage profiles.

The hub is static, so this script turns raw profiles into one small JSON file
that the /coverage/ page fetches. It is meant to run in CI (nightly and on
demand), not on every request.

Inputs, per module in coverage_policy.json:
  <profiles-dir>/<module>.out   Go cover profile (go test -coverprofile)
  <profiles-dir>/<module>.json  coverage.py JSON report

Output:
  landing/coverage/data.json

Usage:
  python3 scripts/coverage_report.py \
      --profiles-dir /tmp/coverage \
      --out landing/coverage/data.json \
      --commit "$(git rev-parse --short HEAD)" \
      --source github-actions
"""

from __future__ import annotations

import argparse
import fnmatch
import json
import os
import re
import sys
from collections import defaultdict
from datetime import datetime, timezone

GO_LINE = re.compile(r"^(.+):(\d+)\.(\d+),(\d+)\.(\d+) (\d+) (\d+)$")
GENERATED_SUFFIXES = (".pb.go", "_grpc.pb.go", "_generated.go")


def parse_go_blocks(path: str) -> dict[tuple, tuple[int, int]]:
    """Return {(file, startLine, startCol): (statements, max_count)}."""
    blocks: dict[tuple, tuple[int, int]] = {}
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            match = GO_LINE.match(line.strip())
            if not match:
                continue
            file, sl, sc, _el, _ec, statements, count = match.groups()
            key = (file, int(sl), int(sc))
            previous = blocks.get(key)
            blocks[key] = (int(statements), max(previous[1] if previous else 0, int(count)))
    return blocks


def relpath(file: str, module_path: str) -> str:
    if module_path and file.startswith(module_path + "/"):
        return file[len(module_path) + 1 :]
    return file


def within(package: str, prefix: str) -> bool:
    return package == prefix or package.startswith(prefix + "/")


def full_prefix(module_path: str, prefix: str) -> str:
    if not prefix:
        return module_path
    if prefix.startswith("/"):
        return module_path + prefix
    return prefix


def classify(module: dict, file: str, package: str) -> tuple[str | None, str]:
    """Return (exclusion reason or None, tier)."""
    module_path = module.get("module_path") or ""
    rel = relpath(file, module_path)
    base = os.path.basename(file)

    if base.endswith(GENERATED_SUFFIXES) or base.startswith("zz_generated"):
        return "generated", "excluded"
    for pattern in module.get("exclude_files") or []:
        if fnmatch.fnmatch(rel, pattern) or fnmatch.fnmatch(base, pattern):
            return "excluded", "excluded"

    cmd_pkg = module_path + "/cmd"
    if package == cmd_pkg or "/cmd/" in package:
        return "cmd", "excluded"

    for prefix in module.get("exclude") or []:
        if within(package, full_prefix(module_path, prefix)):
            return "provider", "excluded"

    for prefix in module.get("tier_a") or []:
        if within(package, full_prefix(module_path, prefix)):
            return None, "A"
    return None, "B"


def pct(covered: int, statements: int) -> float:
    if statements <= 0:
        return 0.0
    return round(100.0 * covered / statements, 1)


def summarize(statements: int, covered: int) -> dict:
    return {
        "statements": statements,
        "covered": covered,
        "pct": pct(covered, statements),
    }


def load_module(module: dict, profiles_dir: str, profile_path: str | None = None, target: float = 90) -> dict:
    name = module["name"]
    profile = profile_path or os.path.join(profiles_dir, module.get("profile") or f"{name}.out")
    language = module.get("language", "Go")
    tests = None
    if profiles_dir:
        tests_file = os.path.join(profiles_dir, f"{name}.tests")
        if os.path.exists(tests_file):
            try:
                with open(tests_file, encoding="utf-8") as fh:
                    tests = int(fh.read().strip() or 0)
            except ValueError:
                tests = None
    result = {
        "name": name,
        "title": module.get("title") or name,
        "repo": module.get("repo") or "",
        "language": language,
        "tests": tests,
        "available": False,
        "packages": [],
        "tier_a": summarize(0, 0),
        "tier_b": summarize(0, 0),
        "logic": summarize(0, 0),
        "raw": summarize(0, 0),
        "excluded": {"statements": 0},
        "status": "no-data",
    }
    if not os.path.exists(profile):
        return result

    result["available"] = True
    packages: dict[str, dict] = defaultdict(lambda: {"statements": 0, "covered": 0, "tier": "B"})
    raw_total = raw_covered = 0
    excluded_total = 0
    excluded_reasons: dict[str, int] = defaultdict(int)

    if language == "Python":
        with open(profile, encoding="utf-8") as fh:
            data = json.load(fh)
        for file, entry in (data.get("files") or {}).items():
            summary = entry.get("summary") or {}
            statements = int(summary.get("num_statements") or 0)
            if statements <= 0:
                continue
            covered = int(summary.get("covered_lines") or 0)
            # Python: one row per module file. It is more actionable than a
            # whole-directory average (e.g. agent/tools.py vs agent/loop.py).
            package = file
            reason, tier = classify(module, file, package)
            raw_total += statements
            raw_covered += covered
            if reason:
                excluded_total += statements
                excluded_reasons[reason] += statements
                continue
            pkg = packages[package]
            pkg["statements"] += statements
            pkg["covered"] += covered
            if tier == "A":
                pkg["tier"] = "A"
    else:
        for (file, _sl, _sc), (statements, count) in parse_go_blocks(profile).items():
            package = os.path.dirname(file)
            reason, tier = classify(module, file, package)
            raw_total += statements
            if count > 0:
                raw_covered += statements
            if reason:
                excluded_total += statements
                excluded_reasons[reason] += statements
                continue
            pkg = packages[package]
            pkg["statements"] += statements
            if count > 0:
                pkg["covered"] += statements
            if tier == "A":
                pkg["tier"] = "A"

    tier_a_total = tier_a_covered = 0
    tier_b_total = tier_b_covered = 0
    rows = []
    for package, pkg in packages.items():
        if pkg["tier"] == "A":
            tier_a_total += pkg["statements"]
            tier_a_covered += pkg["covered"]
        else:
            tier_b_total += pkg["statements"]
            tier_b_covered += pkg["covered"]
        rows.append(
            {
                "package": package,
                "tier": pkg["tier"],
                "statements": pkg["statements"],
                "covered": pkg["covered"],
                "pct": pct(pkg["covered"], pkg["statements"]),
                "missed": pkg["statements"] - pkg["covered"],
                "status": "pass" if pct(pkg["covered"], pkg["statements"]) >= target else "below-target",
            }
        )
    rows.sort(key=lambda row: (row["tier"] != "A", -row["missed"], row["package"]))

    logic_total = tier_a_total + tier_b_total
    logic_covered = tier_a_covered + tier_b_covered
    result.update(
        {
            "tier_a": summarize(tier_a_total, tier_a_covered),
            "tier_b": summarize(tier_b_total, tier_b_covered),
            "logic": summarize(logic_total, logic_covered),
            "raw": summarize(raw_total, raw_covered),
            "excluded": {"statements": excluded_total, "reasons": dict(excluded_reasons)},
            "packages": rows,
        }
    )
    if tier_a_total > 0:
        result["status"] = "pass" if pct(tier_a_covered, tier_a_total) >= target else "below-target"
    else:
        result["status"] = "no-data"
    return result


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--policy", default=os.path.join(os.path.dirname(__file__), "coverage_policy.json"))
    parser.add_argument("--profiles-dir", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--commit", default=os.environ.get("GITHUB_SHA", "")[:12])
    parser.add_argument("--source", default="local")
    args = parser.parse_args()

    with open(args.policy, encoding="utf-8") as fh:
        policy = json.load(fh)

    target = float(policy.get("policy", {}).get("tier_a_target", 90))
    modules = [load_module(module, args.profiles_dir, target=target) for module in policy["modules"]]
    missing = [module["name"] for module in modules if not module["available"]]

    def total(key: str) -> dict:
        statements = sum(module[key]["statements"] for module in modules)
        covered = sum(module[key]["covered"] for module in modules)
        return summarize(statements, covered)

    tests_total = sum(module["tests"] for module in modules if isinstance(module.get("tests"), int))
    tests_modules = sum(1 for module in modules if isinstance(module.get("tests"), int))

    snapshot = {
        "schema": policy.get("schema", 1),
        "generated_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "commit": args.commit,
        "source": args.source,
        "policy": policy.get("policy", {}),
        "totals": {
            "tier_a": total("tier_a"),
            "tier_b": total("tier_b"),
            "logic": total("logic"),
            "raw": total("raw"),
            "tests": {"count": tests_total, "modules": tests_modules},
        },
        "modules": modules,
        "missing": missing,
    }

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    tmp = args.out + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(snapshot, fh, indent=2, sort_keys=False)
        fh.write("\n")
    os.replace(tmp, args.out)

    print(f"wrote {args.out}")
    for key in ("tier_a", "tier_b", "logic", "raw"):
        item = snapshot["totals"][key]
        print(f"  {key:8s} {item['covered']:6d}/{item['statements']:<6d} {item['pct']:5.1f}%")
    if missing:
        print("  missing profiles: " + ", ".join(missing), file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
