"""Extract default FX bindings for the registered operators and enemies."""

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import bundles
import roster
from fx.mounts import read_mounts
from fx.projectiles import read_projectiles
from fx.units import Resources, enemy, operator
from output import write_tables


def extract(root):
    skill_table = json.loads((roster.EXCEL / "skill_table.json").read_bytes())
    equipped = roster.operators(skill_table)
    entries = roster.enemies()
    characters, skills = bundles.read_operators(root, equipped)
    enemies = bundles.read_enemies(root, {entry["prefab"] for entry in entries.values()})
    resources = Resources({row["templateKey"]: row for row in bundles.read_templates(root)})

    operators = {
        key: operator(key, characters[key], slots, skills, resources)
        for key, slots in equipped.items()
    }
    targets = {
        key: enemy(enemies[entry["prefab"]], entry, resources)
        for key, entry in entries.items()
    }
    projectiles = read_projectiles(root, resources)
    mounts = read_mounts(root, resources.prefabs)
    return {
        "operators": operators,
        "enemies": targets,
        "projectiles": projectiles,
        "mounts": dict(sorted(mounts.items())),
    }, {
        "unresolved": sorted(resources.unresolved),
        "missingProjectiles": sorted(resources.projectiles - projectiles.keys()),
        "missingPrefabs": sorted(resources.prefabs - mounts.keys()),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="Arknights_Data/StreamingAssets/AB/Windows")
    parser.add_argument("--output", type=Path, default=Path("assets/fx-bindings"))
    parser.add_argument("--report", type=Path, help="Write unresolved bindings to a separate file")
    args = parser.parse_args()
    tables, report = extract(args.root)
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    for group, values in report.items():
        if values:
            print(f"{group} ({len(values)}): {', '.join(values)}", file=sys.stderr)
    if any(report.values()):
        raise SystemExit("Unresolved FX bindings. No tables written.")

    write_tables({args.output / f"{name}.json": values for name, values in tables.items()})
    print(", ".join(f"{len(table)} {name}" for name, table in tables.items()))


if __name__ == "__main__":
    main()
