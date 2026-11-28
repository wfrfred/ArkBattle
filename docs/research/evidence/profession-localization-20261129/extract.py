"""Match the fixed CN profession dictionary to English client display names."""

import hashlib
import json
import re
import sys
from pathlib import Path

cn_path, en_path, output = map(Path, sys.argv[1:4])
cn = json.loads(cn_path.read_text())
en = json.loads(en_path.read_text())
profession_names = {
    512: ("PIONEER", "VANGUARD"),
    1: ("WARRIOR", "GUARD"),
    4: ("TANK", "DEFENDER"),
    2: ("SNIPER", "SNIPER"),
    32: ("CASTER", "CASTER"),
    8: ("MEDIC", "MEDIC"),
    16: ("SUPPORT", "SUPPORTER"),
    64: ("SPECIAL", "SPECIALIST"),
}

rows = []
for key, mask in cn["subProfToProfDict"].items():
    raw, name = profession_names[mask]
    localized = en["subProfDict"].get(key)
    if localized is not None and en["subProfToProfDict"][key] != mask:
        raise ValueError("locale profession mapping mismatch: " + key)
    label = localized["subProfessionName"] if localized is not None else None
    canonical = (
        re.sub(r"[^A-Za-z0-9]+", "_", label).upper()
        if label is not None
        else {"supportiveranger": "SUPPORTIVE_RANGER"}[key]
    )
    rows.append({
        "rawProfession": raw,
        "professionMask": mask,
        "profession": name,
        "subProfessionId": key,
        "zhName": cn["subProfDict"][key]["subProfessionName"],
        "enName": label,
        "subProfession": canonical,
    })

class_evidence = []
for raw, name in profession_names.values():
    for identity, mission in en["missionList"].items():
        if any(
            isinstance(p, str) and (p == raw or p.endswith("," + raw))
            for p in mission.get("paramList", []) or []
        ) and re.search(r"\b" + name + r"\b", mission.get("desc") or "", re.I):
            class_evidence.append({
                "rawProfession": raw,
                "enName": name.title(),
                "source": {
                    "paramList": f"/missionList/{identity}/paramList",
                    "desc": f"/missionList/{identity}/desc",
                },
            })
            break

assert len(class_evidence) == len(profession_names)
output.write_text(json.dumps({
    "sources": {
        "cn": {
            "url": "https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData/17759cc8cdf37388414145d16262a3a06f3ab25e/zh_CN/gamedata/excel/uniequip_table.json",
            "sha256": hashlib.sha256(cn_path.read_bytes()).hexdigest(),
        },
        "en": {
            "url": "https://raw.githubusercontent.com/ArknightsAssets/ArknightsGamedata/e0cd8f274ffbcf57ed0b0684cb681620478ffe0e/en/gamedata/excel/uniequip_table.json",
            "sha256": hashlib.sha256(en_path.read_bytes()).hexdigest(),
            "commitDate": "2026-11-16T19:00:39Z",
        },
    },
    "scope": "All keys in the local CN uniequip_table.subProfToProfDict; match EN subProfDict by raw subProfessionId. Profession labels cross-referenced with matching missionList descriptors.",
    "classEvidence": class_evidence,
    "subProfessions": rows,
}, ensure_ascii=False, indent=2) + "\n")
