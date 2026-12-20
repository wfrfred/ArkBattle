"""Compile the registered operators' default skin and ability bindings offline."""

import argparse
import json
import subprocess
from pathlib import Path

from bundles import read_bindings, read_switches

EXCEL = Path("assets/arknights-game-data/zh_CN/gamedata/excel")
OUTPUT = Path("assets/spine-bindings/operators.json")

# Named by Content's currentMode or modeTransition, independently of static skill selection.
RUNTIME_MODES = {
    "char_1016_agoat2": {"S3_End"},
    "char_1023_ghost2": {"Stand", "S1"},
    "char_1040_blaze2": {"Reborn"},
    "char_4016_kazema": {"Stand"},
    "char_4037_demetr": {"S3_Resapwn", "S3_Restore"},
    "char_4047_pianst": {"Empty"},
    "char_4065_judge": {"S1_Charge"},
    "char_4098_vvana": {"S1", "S3_1", "S3_2"},
    "char_4133_logos": {"S3_End"},
    "char_4145_ulpia": {"S3_Respawn_A", "S3_Restore"},
    "char_4165_ctrail": {"S1", "S1_Landing", "S2", "S2_Landing"},
    "char_4179_monstr": {"S3_Reborn", "S3_Restore"},
    "char_4193_lemuen": {"S3_End"},
    "char_4222_taraxa": {"S1_FlyLoop", "S1_FlyEnd", "S2_FlyLoop", "S2_FlyEnd"},
    "char_426_billro": {"S1", "S1_Enhance", "S2", "S2_Enhance", "S3", "S3_Enhance"},
}


# These extra abilities have their own execution, outside the mode's normal attack.
EXTRA_ACTIONS = {
    "char_1023_ghost2": ("skchr_ghost2_1/ExchangeHp", "specter-the-unchained/exchange"),
    "char_4047_pianst": ("skchr_pianst_2/FinalAttack", "czerny/final-attack"),
}
TRANSITIONS = {
    "char_4037_demetr": {
        "FLIGHT": "skchr_demetr_3/FlyToTarget",
        "RETURN": "skchr_demetr_3/RespawnEnd",
    },
    "char_4145_ulpia": {"RETURN": "skchr_ulpia_3/RespawnEnd"},
}


# Resolve non-equivalent abilities by the choice made in Content, before mapping animation keys.
BRANCHES = {
    "char_1034_jesca2": ("byAction", {
        "ExtraBomb": "jessica-the-liberated/extra-bomb",
        "S3Attack": "jessica-the-liberated/s3-attack",
    }),
    "char_2025_shu": ("byVariant", {"Attack": "ATTACK", "Heal": "HEAL"}),
    "char_4193_lemuen": ("byVariant", {"Aim": "AIM", "Normal": "NORMAL"}),
    "char_4207_branch": ("byAction", {
        "FirstAttack": "branch/s2-opening", "AbilityName": "branch/s2-group",
    }),
    "char_420_flamtl": ("byVariant", {
        "Attack": "ATTACK", "Attack_T1": "COUNTER", "Attack_T1+": "COUNTER",
    }),
    "char_427_vigil": ("byVariant", {"Attack_A": "A", "Attack_B": "B", "Attack_C": "C"}),
    "char_4211_snhunt": ("byVariant", {
        "Attack": "ATTACK", "ReloadAttack": "RELOAD_ATTACK", "Reload": "RELOAD",
    }),
}


def prefab_key(slot, skill_table):
    if slot["overridePrefabKey"]:
        return slot["overridePrefabKey"]
    skill = slot["skillId"]
    key, = {level["prefabId"] or skill for level in skill_table[skill]["levels"]}
    return key


def roster(skill_table):
    ids = subprocess.check_output([
        "node", "--input-type=module", "-e",
        'import {operatorFactories} from "arkbattle/content/operators/catalog.js";'
        'console.log(JSON.stringify([...operatorFactories.keys()]));',
    ])
    characters = json.loads((EXCEL / "character_table.json").read_bytes())
    characters.update(json.loads((EXCEL / "char_patch_table.json").read_bytes())["patchChars"])
    return {
        key: {s["skillId"]: prefab_key(s, skill_table)
              for s in characters[key]["skills"]}
        for key in sorted(json.loads(ids))
    }


def fields(**items):
    return {key: value for key, value in items.items() if value is not None and value != ""}


def walk(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from walk(child)
    elif isinstance(value, list):
        for child in value:
            yield from walk(child)


def mode_nodes(actions, direction):
    for node in actions:
        condition = node.get("_conditionNode", {})
        kind = node["$type"].rsplit("+", 1)[-1]
        if kind == "AlwaysExecuteNodeList":
            for group in node["_nodes"]:
                yield from mode_nodes(group, direction)
        elif kind == "SwitchDirection" and not node["_useCustomDirection"]:
            yield from mode_nodes(node[f"_{direction.lower()}Nodes"], direction)
        elif kind == "ModifyAnimatorHookerReplacePair":
            yield node
        elif kind == "SwitchMode":
            if not node["_restoreDefault"]:
                yield node
        elif ((condition.get("$type", "").endswith("+CheckCharacterDefaultDirection")
               and not condition["_useBB"]) or
              (condition.get("$type", "").endswith("+CheckFaceDirection")
               and condition["_target"] == "BUFF_OWNER")):
            branch = "_succeedNodes" if condition["_direction"] == direction else "_failNodes"
            yield from mode_nodes(node.get(branch, []), direction)
        elif any(n.get("$type", "").endswith("+SwitchMode") for n in walk(node)):
            # Conditional modes depend on battle state which is absent from the asset manifest.
            yield None


def mode_index(rows, root, templates, direction, defaults, replacements):
    indices = set()
    wrapped = {
        pointer["m_PathID"]
        for row in rows if row["component"] == "ActiveAbilityWrapper"
        for pointer in row["value"]["_wrappedAbilities"]["Array"]
        if pointer["m_FileID"] == 0
    }
    for row in rows:
        data = row["value"]
        if data.get("_switchToMode", -1) >= 0:
            indices.add(data["_switchToMode"])
        if row["component"] == "BuffAfterSkill":
            continue
        if (row["component"] == "PassiveBuffAbility" and row["id"] not in wrapped and
                not (root["component"] == "PassiveSkill" and root["owner"] == row["owner"])):
            continue
        if row["component"] == "GlobalAuraAbility":
            data = data.get("_passiveBuffs")
        for buff in walk(data):
            actions = templates.get(buff.get("templateKey"))
            if not actions:
                continue
            for node in mode_nodes(actions, direction):
                if node is None:
                    indices.add(None)
                elif "_replaceAnimPairs" in node:
                    pairs = replacements.setdefault((node["_modeIndex"], direction), {})
                    for pair in node["_replaceAnimPairs"]:
                        pairs[pair["fromAnimKey"]] = pair["toAnimKey"]
                elif node["_loadModeFromBlackboard"]:
                    mode, = {entry["value"] for entry in buff["blackboard"]["Array"]
                             if entry["key"].lower() == "mode"} or {defaults}
                    if mode is None and buff["templateKey"] in {
                        "switch_mode_restart_fsm", "switch_mode_restart_fsm_if_alive"
                    }:
                        mode = node["_modeIndex"]
                    indices.add(mode)
                else:
                    indices.add(node["_modeIndex"])
    if len(indices) == 1 and None not in indices:
        return int(indices.pop())
    return None


def directional(resolve):
    normal = resolve("RIGHT")
    result = dict(normal)
    for direction in ("DOWN", "UP"):
        other = resolve(direction)
        if other != normal:
            result[direction.lower()] = other
    return result


def channel_clips(channel, direction, clip):
    override = channel.get(f"_override{direction.title()}Animation")
    values = channel[f"_{direction.lower()}"] if override else channel["_default"]
    return fields(begin=clip(values["beginAnim"]), body=clip(values["loopAnim"]),
                  end=clip(values["endAnim"]))


class Prefab:
    def __init__(self, rows):
        self.rows = rows
        self.objects = {r["id"]: r for r in rows}

    def resolve(self, pointer):
        if pointer["m_FileID"] == 0:
            return self.objects.get(pointer["m_PathID"])

    def attached(self, row, component):
        return next((other["value"] for other in self.rows
                     if other["owner"] == row["owner"] and other["component"] == component), None)

    def animation(self, row, direction, clip):
        if not row:
            return {}
        data = row["value"]
        if "_abilities" in data or "_abilityConfigs" in data:
            pointers = (data["_abilities"]["Array"] if "_abilities" in data else
                        [config["_ability"] for config in data["_abilityConfigs"]["Array"]])
            choices = [self.animation(self.resolve(p), direction, clip) for p in pointers]
            if row["component"] == "AbilityParallelGroup":
                choices = [choice for choice in choices if choice != {}]
            if choices and all(x == choices[0] for x in choices):
                return choices[0]
            if row["component"] == "AbilityRandomGroup" and all(choices):
                return {"variants": choices}
            return None
        side = direction.lower()
        body = data.get(f"_{side}AnimKey") or data.get("_animKey")
        end = data.get(f"_{side}EndAnimKey") or data.get("_endAnimKey")
        part = self.attached(row, "ThreePartOneshotAnimation")
        if part:
            override = part.get(f"_{side}", {}) if part.get(f"_override{side.title()}Animation") else {}
            return fields(
                begin=clip(override.get("beginAnim") or part["_beginAnim"]),
                body=clip(override.get("oneshotAnim") or part["_oneshotAnim"]),
                end=clip(override.get("endAnim") or part["_endAnim"] or end),
            )
        return fields(body=clip(body), end=clip(end))

    def strike(self, ability, direction, clip):
        channel = self.attached(ability, "ThreePartChannelingAnimation") if ability else None
        if channel:
            return dict(channel_clips(channel, direction, clip), channel=True)
        attack = self.animation(ability, direction, clip)
        if attack is not None:
            if attack and attack.get("end") == clip("Idle"):
                attack.pop("end", None)
            return attack

        data = ability["value"]
        pointers = (data["_abilities"]["Array"] if "_abilities" in data else
                    [config["_ability"] for config in data["_abilityConfigs"]["Array"]])
        children = [self.resolve(p) for p in pointers]
        key = ability["path"].partition("/")[0]
        if key not in BRANCHES:
            raise ValueError(f"Unmapped attack group: {ability['path']}")
        selector, names = BRANCHES[key]
        if key == "char_427_vigil" and (not data["_selectAbilitySequentially"] or
                [c["path"].rsplit("/", 1)[-1] for c in children] != list(names)):
            raise ValueError(f"Unexpected ability sequence: {ability['path']}")
        branches = {}
        for child in children:
            branch = names[child["path"].rsplit("/", 1)[-1]]
            binding = self.strike(child, direction, clip)
            if key == "char_4193_lemuen" and branch == "AIM":
                binding["endOnRelease"] = True
            if branch in branches and binding != branches[branch]:
                raise ValueError(f"Conflicting attack branches: {child['path']}")
            branches[branch] = binding
        if key == "char_4211_snhunt":
            branches["RELOAD_NEXT"] = fields(body=branches["RELOAD"]["body"])
        return {selector: branches}

    def mode(self, row, mapper, loops, index, overrides):
        mode = row["value"]
        hook = self.resolve(mode["_animatorHooker"])
        pairs = hook["value"]["_replaceAnimPairs"]["Array"] if hook else []
        original = {p["fromAnimKey"]: p["toAnimKey"] for p in pairs}

        def resolve(direction):
            replacements = original | overrides.get((index, direction), {})

            def clip(key):
                return mapper.get(replacements.get(key, key))

            ability = self.resolve(mode["_attack"])
            attack = self.strike(ability, direction, clip)
            idle_key = replacements.get("Idle", "Idle")
            return fields(idle=clip("Idle"), idleOnce=True if loops.get(idle_key) == 0 else None,
                          attack=attack, stun=clip("Stun"), die=clip("Die"),
                          transition=clip("Born") if "Born" in replacements else None)

        return directional(resolve)

    def cast(self, row, direction, clip):
        if row["component"] == "AbilitySequenceGroup":
            return [name for p in row["value"]["_abilities"]["Array"]
                    if (child := self.resolve(p))
                    for name in self.cast(child, direction, clip)]
        attack = self.animation(row, direction, clip)
        return [attack] if attack and "body" in attack else []

    def skill(self, mapper, templates, defaults, names, overrides):
        root, = (r for r in self.rows if "_playSkillBeginAnim" in r["value"])
        data = root["value"]
        attack_driven = (root["component"] in {"ReplacementSkill", "ReplacementSkillFixed", "ReplacementSkillAsAttack"} or
                         self.attached(root, "ThreePartOneshotAnimation") is not None)
        base = data["_defaultModeIndex"]
        channel = self.attached(root, "ThreePartChannelingAnimation")
        children = [r["value"] for r in self.rows
                    if r["owner"] != root["owner"] and r["component"] == "ThreePartChannelingAnimation"]
        abilities = [r for r in self.rows if r["owner"] == root["owner"] and
                     any(k in r["value"] for k in ("_animKey", "_abilities", "_abilityConfigs"))]

        def resolve(direction):
            mode = mode_index(self.rows, root, templates, direction, defaults, overrides)
            mode_count = len(names)
            if base >= mode_count or (mode is not None and not 0 <= mode < mode_count):
                raise ValueError((root["path"], mode))
            opening = data["_beginAnimDown"] if direction == "DOWN" else ""
            binding = fields(
                base=names[base] if base > 0 else None,
                mode=names[mode] if mode is not None else None,
                begin=mapper.get(opening or data["_beginAnim"]) if data["_playSkillBeginAnim"] else None,
            )
            if root["component"] == "PassiveSkill" and mode is not None:
                binding["base"] = binding.pop("mode")
            if root["path"] == "skchr_vvana_1":
                strikes = {r["path"].rsplit("/", 1)[-1]: self.strike(r, direction, mapper.get)
                           for r in self.rows if r["component"] == "MultiMeleeAttack"}
                binding["attack"] = strikes["S1_Attack2"]
                binding["attackByMode"] = {"S1": strikes["S1_Attack"]}
            elif attack_driven and len(abilities) == 1:
                attack = self.animation(abilities[0], direction, mapper.get)
                if attack:
                    binding["attack"] = attack
            elif not attack_driven:
                sequence = [name for ability in abilities for name in self.cast(ability, direction, mapper.get)]
                if sequence:
                    binding["cast"] = sequence
            if channel:
                binding["channel"] = channel_clips(channel, direction, mapper.get)
            elif len(children) == 1 and "cast" not in binding:
                # A later channel in a mixed sequence cannot start at activation.
                binding["channel"] = channel_clips(children[0], direction, mapper.get)
            return binding

        return directional(resolve)


def compile_bindings(operators, characters, skins, skills, templates, skill_table):
    bindings = {}
    for key, equipped in operators.items():
        prefab = Prefab(characters[key])
        character, = (r for r in prefab.rows if r["component"] == "Character")
        animator, = skins[key]
        animations = animator["value"]["_animations"]["Array"]
        mapper = {e["animKey"]: e["animName"] for e in animations if e["animName"]}
        speeds = {e["animName"]: e["speed"] for e in animations if e["speed"] != 1}
        loops = {e["animKey"]: e["loop"] for e in animations}
        rows = [prefab.resolve(p) for p in character["value"]["_modes"]["Array"]]
        names = [row["path"].rsplit("/", 1)[-1] for row in rows]
        if names[0] != "Default" or len(names) != len(set(names)):
            raise ValueError(f"Invalid mode names: {key} {names}")
        overrides = {}
        actions = {}
        for skill, source in equipped.items():
            values = {next((x["value"] for x in level["blackboard"]
                            if x["key"].lower() == "mode"), None)
                      for level in skill_table[skill]["levels"]}
            if len(values) != 1:
                raise ValueError(f"Level-dependent mode: {skill}")
            actions[skill] = Prefab(skills[source]).skill(mapper, templates, values.pop(), names, overrides)
        selected = {"Default"} | RUNTIME_MODES.get(key, set())
        selected.update(row[k] for row in walk(actions) for k in ("base", "mode") if k in row)
        if missing := selected.difference(names):
            raise ValueError(f"Missing modes: {key} {missing}")
        modes = {names[i]: prefab.mode(row, mapper, loops, i, overrides)
                 for i, row in enumerate(rows) if names[i] in selected}

        def extra_clip(path):
            source = equipped[path.partition("/")[0]]
            row, = (r for r in skills[source] if r["path"] == path and "_animKey" in r["value"])
            return mapper[row["value"]["_animKey"]]

        transitions = {name: extra_clip(path) for name, path in TRANSITIONS.get(key, {}).items()}
        if key in EXTRA_ACTIONS:
            path, action = EXTRA_ACTIONS[key]
            modes["Empty"]["attack"] = {"byAction": {action: {"body": extra_clip(path)}}}
        elif key == "char_4098_vvana":
            modes["S3_2"]["begin"] = mapper["Skill_3_Begin_B"]
        elif key == "char_4179_monstr":
            modes["S3_Restore"]["transition"] = mapper["Skill_3_Back"]
        bindings[key] = fields(modes=modes, skills=actions, speeds=speeds or None,
                               transitions=transitions or None)
    return bindings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="Arknights_Data/StreamingAssets/AB/Windows")
    args = parser.parse_args()
    skill_table = json.loads((EXCEL / "skill_table.json").read_bytes())
    operators = roster(skill_table)
    inputs = {k: list(v.values()) for k, v in operators.items()}
    rows = read_bindings(args.root, inputs)
    bindings = compile_bindings(operators, *rows, read_switches(args.root), skill_table)
    OUTPUT.write_text(json.dumps(bindings, indent=2, ensure_ascii=False) + "\n")
    subprocess.run(["node_modules/.bin/prettier", "--write", OUTPUT], check=True)
    print(f"{len(bindings)} operators, {sum(len(v['modes']) for v in bindings.values())} modes")


if __name__ == "__main__":
    main()
