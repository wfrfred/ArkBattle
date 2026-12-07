#!/usr/bin/env python3
"""Read the current Meteorite S2 emitter and the exact logic projectile components."""
import argparse
import json
import runpy
from pathlib import Path

helper = runpy.run_path("docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py")
SELECTION = {
    "skills": {
        -788081856324227852: (
            "_projectileKey", "_waitForProjectileInvalid", "_notClearProjectileWhenCastEnd",
            "_fireAttackFinishWhenProjectileInvalid", "_minPostDelayWhenProjectileInvalid",
            "_waitForAnimEndWhenProjectileInvalid", "_attackType", "_damageType", "_activeBuffs",
            "_atkScaleKey",
        ),
    },
    "projectiles": {
        -8422301808871121913: (
            "_lifeTime", "_stopAfterMaxHit", "_stopAfterFirstHit",
            "_stopWhenSourceInvalid", "_alwaysHitTraceTargetInTheEnd",
            "_alwaysHitTraceTargetWhenReached", "_alwaysReachInTheEnd",
        ),
        8989121804386655239: ("_onlyCheckHitWhenReachTarget", "_onlyCheckHitWhenStop", "_rangeToLoad"),
        -5069836470354420729: ("_speed", "_delayAfterReached", "_delayTime"),
        8887406031595585558: ("_speed", "_delayAfterReached", "_delayTime"),
        2377813011699168137: ("_speed", "_delayAfterReached", "_delayTime"),
    },
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    base = args.game / "Arknights_Data/StreamingAssets/AB/Windows/battle/prefabs"
    inputs, rows = [], []
    for name, selection in SELECTION.items():
        source, = base.glob(f"*{name}.*.ab")
        inputs.append(helper["fingerprint"](source))
        found = set()
        for file, data in helper["bundle"](source)[0]:
            if file.endswith((".resS", ".resource")):
                continue
            layouts, _ = helper["helper"].trees(data)
            objects = {o["id"]: o for o in helper["serialized"](data)["objects"]}
            for path_id, fields in selection.items():
                if path_id not in objects:
                    continue
                obj = objects[path_id]
                value = helper["decode"](data[obj["start"]:obj["start"] + obj["size"]], layouts[obj["typeid"]])
                owner = objects[value["common:374"]["m_PathID"]]
                reader = helper["Reader"](data[owner["start"]:owner["start"] + owner["size"]])
                reader.read(reader.val("i") * 12)
                reader.val("i")
                game_object = reader.string()
                expected_owner = {
                    -788081856324227852: "skchr_meteo_2",
                    8887406031595585558: "projectile_meteo_logic",
                    2377813011699168137: "projectile_meteo_s1_logic",
                }.get(path_id, "projectile_meteo_s2_logic")
                assert game_object == expected_owner
                rows.append({
                    "bundle": source.name, "file": file, "pathId": str(path_id),
                    "gameObject": game_object, "script": value["common:490"],
                    "value": {field: value[field] for field in fields},
                })
                found.add(path_id)
        assert found == set(selection), (source, found)
    args.out.write_text(json.dumps({"provenance": {"inputs": inputs, "scope": "Selected installed prefab fields via serialized type-tree decoding; script PPtrs retained."}, "result": rows}, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
