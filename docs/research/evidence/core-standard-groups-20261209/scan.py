"""Project competition descriptors and static references, not whole Buff templates."""
import argparse
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path

FIELDS = (
    "buffKey", "overrideKey", "overrideType", "disableOverride",
    "independentCharacterSource", "priority", "priorityBBKeys", "templateKey",
    "lifeTimeType", "isDamageMissable", "attributes",
)
SELECTED = (
    "damage_scale[input]", "damage_scale[phy]", "damage_scale[mag]",
    "damage_scale[element]", "damage_resistance", "damage_resistance[IncludePure]",
    "damage_resistance[fly][phy_and_mag]", "damage_reduce_physical",
    "damage_reduce_magical", "damage_reduce_pure", "damage_reduce_element",
    "damage_block_once", "damage_block_once[phy]", "damage_block_once[mag]",
    "spareShot", "peak_performance", "atk_to_atk[final_addition]",
    "def_to_def[final_addition]", "hp_to_hp[final_addition]", "sp_loss",
    "purify", "steal_attr_target", "damage_scale[out_mag]",
    "yato2_e_003_t_2[magic_damage_up]",
)

def walk(value, path=""):
    if isinstance(value, dict):
        yield path, value
        for k, v in value.items():
            yield from walk(v, f"{path}/{k.replace('~', '~0').replace('/', '~1')}")
    elif isinstance(value, list):
        for i, v in enumerate(value):
            yield from walk(v, f"{path}/{i}")

def project(o):
    return {k: o.get(k) for k in FIELDS}

def group(o):
    if o.get("disableOverride") or o.get("independentCharacterSource"):
        return None
    return o.get("overrideKey") or o.get("buffKey")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path,
                        default=Path("assets/arknights-game-data/zh_CN/gamedata"))
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    paths = [args.data / "buff_table.json", args.data / "battle/buff_template_data.json"]
    db, templates = [json.loads(p.read_bytes()) for p in paths]
    references = defaultdict(list)
    groups = defaultdict(list)
    types = Counter()
    unresolved = Counter()
    count = 0
    for template, root in templates.items():
        for pointer, o in walk(root):
            when = {"template": template, "pointer": pointer}
            if "buffKey" in o and "overrideType" in o:
                count += 1
                types[o["overrideType"]] += 1
                if o.get("loadFromDB"):
                    key = o["buffKey"]
                    references[key].append({**when, "kind": "loadFromDB"})
                    if key not in db:
                        unresolved[str(key)] += 1
                    continue
                if o["overrideType"] == "DEFAULT" and group(o):
                    groups[group(o)].append({**when, "templateKey": o.get("templateKey")})
            elif "CreateBuffById," in o.get("$type", ""):
                key = o.get("_buffKey")
                if isinstance(key, str):
                    references[key].append({**when, "kind": "CreateBuffById"})
    # DB references are candidates, not a claim that their parent template was
    # bound to a live character, or that all prefab-only callers were found.
    db_groups = defaultdict(list)
    for k, o in db.items():
        if o.get("overrideType") == "DEFAULT" and group(o):
            db_groups[group(o)].append(k)
    for key, uses in references.items():
        if key in db and db[key].get("overrideType") == "DEFAULT" and group(db[key]):
            groups[group(db[key])].extend({**u, "db": key} for u in uses)
    multi = {
        k: {"referenceCount": len(v), "templates": sorted({x["template"] for x in v})}
        for k, v in sorted(groups.items()) if len({x["template"] for x in v}) > 1
    }
    # Selected behavior nodes: filter/opcode only, not complete templates.
    selected_nodes = {}
    for key in SELECTED:
        if key not in templates:
            continue
        selected_nodes[key] = [
            {"pointer": p, "node": o["$type"].split(",")[0].split("+")[-1],
             **{k: o[k] for k in (
                 "_filterDamageType", "_damageMask", "_isOneMinus", "_filterApplyWay",
                 "_applyWayFilter", "_filterModifierKey", "_targetType", "_buffKey",
                 "_useDynamicVar", "_showDamageNumber", "_fixedValue", "_useFixedValue",
                 "_filterApplyWay", "_attributeType", "_overrideSource",
             ) if k in o and not isinstance(o[k], (dict, list))}}
            for p, o in walk(templates[key]) if "$type" in o
        ]
    chosen = ("damage_block_once", "damage_enhance_magical", "glacus_e_trait[sp_recover]",
              "block_add[core]", "mass_loss", "spareShot", "weak[phy][bonus]",
              "weak[ep][bonus]", "damage_resistance[bonus]")
    records = {}
    for key in chosen:
        records[key] = []
        for use in groups[key]:
            row = dict(use)
            if "db" not in row:
                root = templates[row["template"]]
                row["descriptor"] = project(dict(walk(root))[row["pointer"]])
            records[key].append(row)
    result = {
        "scope": "fixed mirror descriptor and direct template reference inventory; no prefab activation claim",
        "inputs": [{"path": str(p), "sha256": hashlib.sha256(p.read_bytes()).hexdigest(),
                    "bytes": p.stat().st_size} for p in paths],
        "counts": {"dbEntries": len(db), "templateEntries": len(templates),
                   "nestedBuffDescriptors": count, "rawOverrideTypes": dict(types),
                   "unpartitionedDefaultKeys": len(groups),
                   "multiTemplateKeys": len(multi)},
        "db": {k: project(o) for k, o in db.items()},
        "dbGroups": dict(sorted(db_groups.items())),
        "dbReferences": {k: references[k] for k in db if references[k]},
        "unknownDBKeys": dict(unresolved),
        "multiTemplateCandidates": multi,
        "selectedNodes": selected_nodes,
        "selectedGroupReferences": records,
    }
    args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")

if __name__ == "__main__":
    main()
