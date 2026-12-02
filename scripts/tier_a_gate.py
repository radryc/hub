#!/usr/bin/env python3
"""Fail when any Tier A package in one module is below the coverage gate.

This is the per-repository gate. Vendor this script plus the module's entry from
coverage_policy.json, then run it from the PR workflow:

  go test ./... -coverpkg=./... -coverprofile=cover.out
  python3 scripts/tier_a_gate.py --module monofs --profile cover.out

  coverage run --source=backend/app -m unittest discover -s tests
  coverage json -o coverage.json
  python3 scripts/tier_a_gate.py --module agent --coverage-json coverage.json
"""

from __future__ import annotations

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from coverage_report import load_module  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--policy", default=os.path.join(os.path.dirname(__file__), "coverage_policy.json"))
    parser.add_argument("--module", help="module name in the policy (required when the policy has more than one)")
    parser.add_argument("--profile", help="Go cover profile")
    parser.add_argument("--coverage-json", help="coverage.py JSON report")
    parser.add_argument("--tier-a-min", type=float, default=None)
    args = parser.parse_args()

    if bool(args.profile) == bool(args.coverage_json):
        parser.error("pass exactly one of --profile or --coverage-json")

    with open(args.policy, encoding="utf-8") as fh:
        policy = json.load(fh)
    modules = policy.get("modules") or []
    if args.module:
        modules = [module for module in modules if module["name"] == args.module]
        if not modules:
            parser.error(f"module {args.module!r} is not in {args.policy}")
    elif len(modules) != 1:
        parser.error("--module is required when the policy contains multiple modules")

    module = modules[0]
    gate = args.tier_a_min
    if gate is None:
        gate = float((policy.get("policy") or {}).get("tier_a_target", (policy.get("policy") or {}).get("tier_a_min", 90)))

    result = load_module(module, profiles_dir="", profile_path=args.profile or args.coverage_json)
    if not result["available"]:
        print(f"no profile data for {module['name']}", file=sys.stderr)
        return 1

    tier_a = [pkg for pkg in result["packages"] if pkg["tier"] == "A"]
    if not tier_a:
        print(f"policy error: {module['name']} has no Tier A packages", file=sys.stderr)
        return 1

    failing = [pkg for pkg in tier_a if pkg["pct"] < gate]
    print(f"{module['name']}: Tier A {result['tier_a']['covered']}/{result['tier_a']['statements']} = {result['tier_a']['pct']}% (gate {gate:g}%)")
    for pkg in sorted(tier_a, key=lambda item: (item["pct"], -item["missed"])):
        mark = "FAIL" if pkg["pct"] < gate else "ok  "
        print(f"  {mark} {pkg['pct']:5.1f}%  {pkg['missed']:5d} missed  {pkg['package']}")
    if failing:
        print(f"\n{len(failing)} Tier A package(s) below {gate:g}%", file=sys.stderr)
        return 1
    print(f"\nall {len(tier_a)} Tier A packages are at or above {gate:g}%")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
